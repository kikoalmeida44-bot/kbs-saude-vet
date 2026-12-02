const KBSStore = (() => {
  const DB_KEY = 'kbs_saude_vet_db_v2';
  const SESSION_KEY = 'kbs_saude_vet_session_v2';

  function getApiBase() {
    if (typeof KBS_API_CONFIG !== 'undefined' && KBS_API_CONFIG.baseUrl) {
      return KBS_API_CONFIG.baseUrl.replace(/\/+$/, '');
    }
    return './api';
  }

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

  function seedDefaultBedsAndWa(db, tenantId, whatsapp) {
    if (!db.beds.some(b => b.tenantId === tenantId)) {
      db.beds.push(
        { id: uid('bed'), tenantId, name: 'Consultório 01', type: 'Consultório', patientId: null, area: null, notes: '' },
        { id: uid('bed'), tenantId, name: 'Consultório 02', type: 'Consultório', patientId: null, area: null, notes: '' },
        { id: uid('bed'), tenantId, name: 'Leito / Baia 01', type: 'Internação', patientId: null, area: null, notes: '' },
        { id: uid('bed'), tenantId, name: 'Leito / Baia 02', type: 'Internação', patientId: null, area: null, notes: '' },
        { id: uid('bed'), tenantId, name: 'Sala Cirúrgica / Procedimentos', type: 'Cirurgia', patientId: null, area: null, notes: '' }
      );
    }
    if (!db.whatsappSettings[tenantId]) {
      db.whatsappSettings[tenantId] = {
        endpoint: '',
        token: '',
        phone: whatsapp || ''
      };
    }
  }

  async function registerTenant(payload) {
    const { unitName, cnpj, address, operationMode, whatsapp, adminName, council, email, password } = payload;
    const db = getDB();

    try {
      const resp = await fetch(`${getApiBase()}/auth.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'register', ...payload })
      });
      if (resp.ok) {
        const data = await resp.json();
        if (!data.ok) return data;

        const tId = data.session.tenantId;
        const uId = data.session.userId;

        if (!db.tenants.some(t => t.id === tId)) {
          db.tenants.push({
            id: tId,
            brand: 'KBS',
            unitName: data.tenant.unitName,
            cnpj: data.tenant.cnpj || '',
            address: data.tenant.address || '',
            operationMode: data.tenant.operationMode,
            whatsapp: data.tenant.whatsapp || '',
            createdAt: new Date().toISOString()
          });
        }
        if (!db.users.some(u => u.id === uId)) {
          db.users.push({
            id: uId,
            tenantId: tId,
            name: data.user.name,
            council: data.user.council || 'Gestor',
            role: data.user.role || 'admin',
            commissionPercent: 0,
            email: data.user.email,
            password
          });
        }
        seedDefaultBedsAndWa(db, tId, whatsapp);
        saveDB(db);
        localStorage.setItem(SESSION_KEY, JSON.stringify({ tenantId: tId, userId: uId }));
        return { ok: true };
      }
    } catch (e) {
      // Fallback local se a API não responder
    }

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

    seedDefaultBedsAndWa(db, tenantId, whatsapp);
    saveDB(db);
    localStorage.setItem(SESSION_KEY, JSON.stringify({ tenantId, userId }));
    return { ok: true };
  }

  async function login(email, password) {
    const db = getDB();

    try {
      const resp = await fetch(`${getApiBase()}/auth.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', email, password })
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data.ok && data.session) {
          const tId = data.session.tenantId;
          const uId = data.session.userId;
          if (!db.tenants.some(t => t.id === tId)) {
            db.tenants.push({
              id: tId,
              brand: 'KBS',
              unitName: data.tenant.unitName,
              cnpj: data.tenant.cnpj || '',
              address: data.tenant.address || '',
              operationMode: data.tenant.operationMode,
              whatsapp: data.tenant.whatsapp || '',
              createdAt: new Date().toISOString()
            });
          }
          if (!db.users.some(u => u.id === uId)) {
            db.users.push({
              id: uId,
              tenantId: tId,
              name: data.user.name,
              council: data.user.council || 'Equipe',
              role: data.user.role || 'admin',
              commissionPercent: 0,
              email: data.user.email,
              password
            });
          }
          seedDefaultBedsAndWa(db, tId, data.tenant.whatsapp);
          saveDB(db);
          localStorage.setItem(SESSION_KEY, JSON.stringify({ tenantId: tId, userId: uId }));
          return { ok: true };
        }
      }
    } catch (e) {
      // Fallback local
    }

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
        ? 'Cadastro do tutor e do pet enviado com sucesso!'
        : 'Cadastro do paciente enviado com sucesso!'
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
