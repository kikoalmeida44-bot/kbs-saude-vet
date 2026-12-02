const KBSStore = (() => {
  const DB_KEY = 'kbs_saude_vet_db_v2';
  const SESSION_KEY = 'kbs_saude_vet_session_v2';

  function getDB() {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw);
    const initial = {
      tenants: [],
      users: [],
      patients: [],
      appointments: [],
      records: [],
      exams: [],
      vaccines: [],
      beds: [],
      inventory: [],
      financial: [],
      whatsappSettings: {}
    };
    localStorage.setItem(DB_KEY, JSON.stringify(initial));
    return initial;
  }

  function saveDB(db) {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  }

  function uid(prefix = 'id') {
    return prefix + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
  }

  function cleanDigits(v) {
    return (v || '').replace(/\D/g, '');
  }

  function getSession() {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
    window.location.href = 'index.html';
  }

  function registerTenant({ unitName, cnpj, address, operationMode, whatsapp, adminName, council, email, password }) {
    const db = getDB();
    if (db.users.some(u => u.email === email)) {
      return { ok: false, message: 'Este e-mail já está cadastrado.' };
    }

    const tenantId = uid('tenant');
    const userId = uid('user');

    db.tenants.push({
      id: tenantId,
      brand: 'KBS',
      unitName,
      cnpj: cnpj || '',
      address: address || '',
      operationMode,
      whatsapp,
      createdAt: new Date().toISOString()
    });

    db.users.push({
      id: userId,
      tenantId,
      name: adminName,
      council: council || 'Gestor',
      role: 'admin',
      commissionPercent: 0,
      email,
      password
    });

    db.beds.push(
      { id: uid('bed'), tenantId, name: 'Consultório 01', type: 'Consultório', patientId: null, area: null, notes: '' },
      { id: uid('bed'), tenantId, name: 'Consultório 02', type: 'Consultório', patientId: null, area: null, notes: '' },
      { id: uid('bed'), tenantId, name: 'Leito / Baia 01', type: 'Internação', patientId: null, area: null, notes: '' },
      { id: uid('bed'), tenantId, name: 'Leito / Baia 02', type: 'Internação', patientId: null, area: null, notes: '' },
      { id: uid('bed'), tenantId, name: 'Sala Cirúrgica / Procedimentos', type: 'Cirurgia', patientId: null, area: null, notes: '' }
    );

    db.whatsappSettings[tenantId] = {
      endpoint: '',
      token: '',
      phone: whatsapp
    };

    saveDB(db);
    localStorage.setItem(SESSION_KEY, JSON.stringify({ tenantId, userId }));
    return { ok: true };
  }

  function login(email, password) {
    const db = getDB();
    const user = db.users.find(u => u.email === email && u.password === password);
    if (!user) {
      return { ok: false, message: 'E-mail ou senha inválidos.' };
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify({ tenantId: user.tenantId, userId: user.id }));
    return { ok: true };
  }

  function getContext() {
    const session = getSession();
    if (!session) return null;
    const db = getDB();
    const tenant = db.tenants.find(t => t.id === session.tenantId);
    const user = db.users.find(u => u.id === session.userId);
    if (!tenant || !user) return null;
    return { db, tenant, user };
  }

  function portalSubmit(payload) {
    const db = getDB();
    const isVet = payload.area === 'veterinary';
    const personId = uid(isVet ? 'pet' : 'pat');
    const cleanPhone = cleanDigits(payload.whatsapp);

    db.patients.push({
      id: personId,
      tenantId: payload.tenantId,
      type: isVet ? 'pet' : 'human',
      name: payload.name,
      whatsapp: cleanPhone,
      cpf: payload.cpf || '',
      birthDate: payload.birthDate || '',
      bloodType: payload.bloodType || '',
      weightKg: payload.weightKg || '',
      allergies: payload.allergies || '',
      insurance: payload.insurance || 'Particular',
      guardian: payload.guardian || '',
      species: payload.species || '',
      breed: payload.breed || '',
      temperament: payload.temperament || '',
      source: 'portal'
    });

    if (payload.complaint || payload.visitType || payload.dateTime) {
      db.appointments.push({
        id: uid('ag'),
        tenantId: payload.tenantId,
        area: isVet ? 'veterinary' : 'medical',
        patientId: personId,
        practitionerId: null,
        type: payload.visitType || (isVet ? 'Consulta Veterinária' : 'Consulta Médica'),
        dateTime: payload.dateTime || new Date().toISOString().slice(0, 16),
        complaint: payload.complaint || 'Solicitação via portal',
        amount: 0,
        status: 'Aguardando Confirmação',
        triage: ''
      });
    }

    saveDB(db);
    return {
      ok: true,
      message: isVet
        ? 'Cadastro do tutor e do pet enviado com sucesso! Você já pode consultar os detalhes abaixo pelo número do tutor.'
        : 'Cadastro do paciente enviado com sucesso! Você já pode consultar os detalhes abaixo pelo seu número.'
    };
  }

  function portalLookupDetailed(digits, areaFilter) {
    const db = getDB();
    const expectedType = areaFilter === 'veterinary' ? 'pet' : 'human';
    const profiles = db.patients.filter(p => p.type === expectedType && cleanDigits(p.whatsapp) === digits);
    const ids = new Set(profiles.map(p => p.id));

    const tenantNames = {};
    db.tenants.forEach(t => { tenantNames[t.id] = t.unitName; });

    const practitionerNames = {};
    db.users.forEach(u => { practitionerNames[u.id] = `${u.name}${u.council ? ' (' + u.council + ')' : ''}`; });

    return {
      profiles,
      tenantNames,
      practitionerNames,
      appointments: db.appointments.filter(a => ids.has(a.patientId) && (a.area || 'medical') === areaFilter),
      exams: db.exams.filter(ex => ids.has(ex.patientId) && (ex.area || 'medical') === areaFilter),
      vaccines: db.vaccines.filter(v => ids.has(v.patientId) && (v.area || 'veterinary') === areaFilter),
      records: db.records.filter(r => ids.has(r.patientId) && (r.area || 'medical') === areaFilter),
      beds: db.beds.filter(b => ids.has(b.patientId) && (b.area || 'medical') === areaFilter)
    };
  }

  return {
    getDB,
    saveDB,
    uid,
    cleanDigits,
    getSession,
    logout,
    registerTenant,
    login,
    getContext,
    portalSubmit,
    portalLookupDetailed
  };
})();
