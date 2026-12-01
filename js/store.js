const KBSStore = (() => {
  const DB_KEY = 'kbs_saude_vet_db_v1';
  const SESSION_KEY = 'kbs_saude_vet_session_v1';

  const CLOUD_CONFIG = {
    enabled: false,
    supabaseUrl: '',
    supabaseAnonKey: ''
  };

  function getDB() {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw);
    const initial = {
      tenants: [],
      users: [],
      guardians: [],
      patients: [],
      appointments: [],
      records: [],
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
    return prefix + '_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }

  function getSession() {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
    window.location.href = 'index.html';
  }

  function registerTenant({ unitName, operationMode, whatsapp, adminName, council, email, password }) {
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
      email,
      password
    });

    const defaultBeds = [
      { id: uid('bed'), tenantId, name: 'Consultório 01', type: 'Consultório', patientId: null, notes: '' },
      { id: uid('bed'), tenantId, name: 'Leito / Baia 01', type: 'Internação', patientId: null, notes: '' },
      { id: uid('bed'), tenantId, name: 'Leito / Baia 02', type: 'Internação', patientId: null, notes: '' },
      { id: uid('bed'), tenantId, name: 'Sala Cirúrgica / Procedimentos', type: 'Cirurgia', patientId: null, notes: '' }
    ];
    db.beds.push(...defaultBeds);

    db.whatsappSettings[tenantId] = {
      provider: 'webhook_custom',
      endpoint: '',
      token: '',
      phone: whatsapp,
      autoConfirm: true,
      autoVaccineReminder: true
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

  return {
    CLOUD_CONFIG,
    getDB,
    saveDB,
    uid,
    getSession,
    logout,
    registerTenant,
    login,
    getContext
  };
})();
