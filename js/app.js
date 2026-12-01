const ctx = KBSStore.getContext();
if (!ctx) {
  window.location.href = 'index.html';
}

const { tenant, user } = ctx;

document.getElementById('sidebarUnitName').textContent = tenant.unitName;
const modeLabels = {
  medical: 'Clínica Médica & Hospital',
  veterinary: 'Clínica Veterinária',
  both: 'Clínica Médica & Veterinária'
};
document.getElementById('sidebarUnitMode').textContent = modeLabels[tenant.operationMode] || 'KBS';
document.getElementById('topUser').textContent = `${user.name} (${user.council || user.role})`;

function openView(viewName, btn) {
  document.querySelectorAll('.view-section').forEach(el => el.classList.add('hidden'));
  document.getElementById('view-' + viewName).classList.remove('hidden');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  document.getElementById('topTitle').textContent = btn ? btn.textContent : 'Sistema KBS';
  renderAll();
}

function getTenantData() {
  const db = KBSStore.getDB();
  const tid = tenant.id;
  const allPatients = db.patients.filter(p => p.tenantId === tid);
  return {
    db,
    medicalPatients: allPatients.filter(p => p.type === 'human'),
    vetPets: allPatients.filter(p => p.type === 'pet'),
    users: db.users.filter(u => u.tenantId === tid),
    appointments: db.appointments.filter(a => a.tenantId === tid),
    records: db.records.filter(r => r.tenantId === tid),
    exams: db.exams.filter(ex => ex.tenantId === tid),
    vaccines: db.vaccines.filter(v => v.tenantId === tid),
    beds: db.beds.filter(b => b.tenantId === tid),
    inventory: db.inventory.filter(i => i.tenantId === tid),
    financial: db.financial.filter(f => f.tenantId === tid),
    wa: db.whatsappSettings[tid] || {}
  };
}

function findPersonByArea(area, id) {
  const { medicalPatients, vetPets } = getTenantData();
  if (area === 'veterinary') {
    const pet = vetPets.find(p => p.id === id);
    return pet ? { ...pet, labelArea: 'Veterinária' } : null;
  }
  const pat = medicalPatients.find(p => p.id === id);
  return pat ? { ...pat, labelArea: 'Médica' } : null;
}

function populateSelectForArea(areaSelectId, targetSelectId, labelId, singularMedical, singularVet) {
  const area = document.getElementById(areaSelectId).value;
  const { medicalPatients, vetPets } = getTenantData();
  const list = area === 'veterinary' ? vetPets : medicalPatients;
  document.getElementById(labelId).textContent = area === 'veterinary' ? `Selecionar ${singularVet}` : `Selecionar ${singularMedical}`;
  document.getElementById(targetSelectId).innerHTML = list.length
    ? list.map(item => `<option value="${item.id}">${item.name}${area === 'veterinary' && item.guardian ? ' — Tutor: ' + item.guardian : ''}</option>`).join('')
    : `<option value="">Nenhum cadastro nesta área</option>`;
}

function populateAppointmentTargets() { populateSelectForArea('agArea', 'agTarget', 'lblAgTarget', 'Paciente', 'Pet'); }
function populateRecordTargets() {
  populateSelectForArea('recArea', 'recTarget', 'lblRecTarget', 'Paciente', 'Pet');
  updateAllergyAlert();
  updateDoseCalculator();
}
function populateExamTargets() { populateSelectForArea('exArea', 'exTarget', 'lblExTarget', 'Paciente', 'Pet'); }
function populateVaccineTargets() { populateSelectForArea('vacArea', 'vacTarget', 'lblVacTarget', 'Paciente', 'Pet'); }

function updateAllergyAlert() {
  const area = document.getElementById('recArea').value;
  const id = document.getElementById('recTarget').value;
  const person = findPersonByArea(area, id);
  const alertBox = document.getElementById('recAllergyAlert');
  if (person && person.allergies) {
    alertBox.textContent = `ALERTA DE ALERGIA / OBSERVAÇÃO (${person.name}): ${person.allergies}`;
    alertBox.classList.remove('hidden');
  } else {
    alertBox.classList.add('hidden');
  }
}

function updateDoseCalculator() {
  updateAllergyAlert();
  const area = document.getElementById('recArea').value;
  const targetId = document.getElementById('recTarget').value;
  const person = findPersonByArea(area, targetId);
  const weight = person ? parseFloat(person.weightKg || 0) : 0;
  const mgKg = parseFloat(document.getElementById('calcMgKg').value || 0);
  const conc = parseFloat(document.getElementById('calcConc').value || 0);

  if (!weight || !mgKg) {
    document.getElementById('calcResult').value = weight ? 'Informe mg/kg' : 'Sem peso cadastrado';
    return;
  }
  const totalMg = (weight * mgKg).toFixed(2);
  document.getElementById('calcResult').value = conc > 0
    ? `${totalMg} mg (${(totalMg / conc).toFixed(2)} ml/unid p/ ${weight}kg)`
    : `${totalMg} mg (p/ ${weight}kg)`;
}

function appendCalculatedDose() {
  const med = document.getElementById('calcMedName').value.trim() || 'Medicamento';
  const res = document.getElementById('calcResult').value;
  if (!res || res.includes('Informe') || res.includes('Sem peso')) return;
  const box = document.getElementById('recPrescription');
  box.value += (box.value ? '\n' : '') + `• ${med}: ${res}`;
}

// MÉDICA CRUD
function resetMedicalForm() {
  document.getElementById('formMedicalPatient').reset();
  document.getElementById('medEditId').value = '';
}

function editMedicalPatient(id) {
  const { medicalPatients } = getTenantData();
  const p = medicalPatients.find(item => item.id === id);
  if (!p) return;
  document.getElementById('medEditId').value = p.id;
  document.getElementById('medName').value = p.name;
  document.getElementById('medCpf').value = p.cpf || '';
  document.getElementById('medWhatsapp').value = p.whatsapp || '';
  document.getElementById('medInsurance').value = p.insurance || '';
  document.getElementById('medWeight').value = p.weightKg || '';
  document.getElementById('medAllergies').value = p.allergies || '';
  document.getElementById('medGuardian').value = p.guardian || '';
}

document.getElementById('formMedicalPatient').addEventListener('submit', (e) => {
  e.preventDefault();
  const db = KBSStore.getDB();
  const editId = document.getElementById('medEditId').value;
  const payload = {
    name: document.getElementById('medName').value.trim(),
    cpf: document.getElementById('medCpf').value.trim(),
    whatsapp: document.getElementById('medWhatsapp').value.trim(),
    insurance: document.getElementById('medInsurance').value.trim() || 'Particular',
    weightKg: document.getElementById('medWeight').value,
    allergies: document.getElementById('medAllergies').value.trim(),
    guardian: document.getElementById('medGuardian').value.trim()
  };

  if (editId) {
    const idx = db.patients.findIndex(p => p.id === editId);
    if (idx !== -1) db.patients[idx] = { ...db.patients[idx], ...payload };
  } else {
    db.patients.push({ id: KBSStore.uid('pat'), tenantId: tenant.id, type: 'human', ...payload });
  }
  KBSStore.saveDB(db);
  resetMedicalForm();
  renderAll();
});

// VETERINÁRIA CRUD
function resetVetForm() {
  document.getElementById('formVetPet').reset();
  document.getElementById('vetEditId').value = '';
}

function editVetPet(id) {
  const { vetPets } = getTenantData();
  const p = vetPets.find(item => item.id === id);
  if (!p) return;
  document.getElementById('vetEditId').value = p.id;
  document.getElementById('vetPetName').value = p.name;
  document.getElementById('vetTutorName').value = p.guardian || '';
  document.getElementById('vetWhatsapp').value = p.whatsapp || '';
  document.getElementById('vetSpecies').value = p.species || 'Canino';
  document.getElementById('vetBreed').value = p.breed || '';
  document.getElementById('vetWeight').value = p.weightKg || '';
  document.getElementById('vetTemperament').value = p.temperament || '';
}

document.getElementById('formVetPet').addEventListener('submit', (e) => {
  e.preventDefault();
  const db = KBSStore.getDB();
  const editId = document.getElementById('vetEditId').value;
  const payload = {
    name: document.getElementById('vetPetName').value.trim(),
    guardian: document.getElementById('vetTutorName').value.trim(),
    whatsapp: document.getElementById('vetWhatsapp').value.trim(),
    species: document.getElementById('vetSpecies').value,
    breed: document.getElementById('vetBreed').value.trim(),
    weightKg: document.getElementById('vetWeight').value,
    temperament: document.getElementById('vetTemperament').value.trim()
  };

  if (editId) {
    const idx = db.patients.findIndex(p => p.id === editId);
    if (idx !== -1) db.patients[idx] = { ...db.patients[idx], ...payload };
  } else {
    db.patients.push({ id: KBSStore.uid('pet'), tenantId: tenant.id, type: 'pet', ...payload });
  }
  KBSStore.saveDB(db);
  resetVetForm();
  renderAll();
});

// AGENDA & TRIAGEM
document.getElementById('formAppointment').addEventListener('submit', (e) => {
  e.preventDefault();
  const targetId = document.getElementById('agTarget').value;
  if (!targetId) {
    alert('Cadastre primeiro na Clínica Médica ou Veterinária.');
    return;
  }
  const db = KBSStore.getDB();
  const amount = parseFloat(document.getElementById('agAmount').value || 0);
  const practitionerId = document.getElementById('agPractitioner').value || null;
  const type = document.getElementById('agType').value;

  db.appointments.push({
    id: KBSStore.uid('ag'),
    tenantId: tenant.id,
    area: document.getElementById('agArea').value,
    patientId: targetId,
    practitionerId,
    type,
    dateTime: document.getElementById('agDateTime').value,
    complaint: document.getElementById('agComplaint').value.trim(),
    amount,
    status: 'Agendado',
    triage: ''
  });

  if (amount > 0) {
    db.financial.unshift({
      id: KBSStore.uid('fin'),
      tenantId: tenant.id,
      desc: `${type} — Agendamento`,
      type: 'income',
      amount,
      practitionerId
    });
  }

  KBSStore.saveDB(db);
  e.target.reset();
  renderAll();
});

document.getElementById('formTriage').addEventListener('submit', (e) => {
  e.preventDefault();
  const db = KBSStore.getDB();
  const ag = db.appointments.find(a => a.id === document.getElementById('triAppointment').value);
  if (!ag) return;
  const vitals = document.getElementById('triVitals').value.trim();
  const priority = document.getElementById('triPriority').value;
  ag.triage = `[${priority}] ${vitals}`;
  ag.status = 'Pronto p/ Atendimento';
  KBSStore.saveDB(db);
  e.target.reset();
  renderAll();
});

function advanceQueue(agId, nextStatus) {
  const db = KBSStore.getDB();
  const item = db.appointments.find(a => a.id === agId);
  if (item) {
    item.status = nextStatus;
    KBSStore.saveDB(db);
    renderAll();
  }
}

function sendAppointmentWhatsApp(agId) {
  const { appointments } = getTenantData();
  const ag = appointments.find(a => a.id === agId);
  if (!ag) return;
  const person = findPersonByArea(ag.area || 'medical', ag.patientId);
  if (!person) return;
  const dt = new Date(ag.dateTime).toLocaleString('pt-BR');
  const msg = `Olá${person.guardian ? ' ' + person.guardian : ''}! Confirmação de ${ag.type} para *${person.name}* na *${tenant.unitName}* em ${dt}.`;
  KBSWhatsApp.sendMessage(tenant.id, person.whatsapp, msg);
}

// PRONTUÁRIO & IMPRESSÃO
document.getElementById('formRecord').addEventListener('submit', (e) => {
  e.preventDefault();
  const targetId = document.getElementById('recTarget').value;
  if (!targetId) return;
  const db = KBSStore.getDB();
  db.records.unshift({
    id: KBSStore.uid('rec'),
    tenantId: tenant.id,
    area: document.getElementById('recArea').value,
    patientId: targetId,
    authorName: `${user.name} (${user.council || user.role})`,
    vitals: document.getElementById('recVitals').value.trim(),
    notes: document.getElementById('recNotes').value.trim(),
    prescription: document.getElementById('recPrescription').value.trim(),
    certificate: document.getElementById('recCertificate').value.trim(),
    createdAt: new Date().toLocaleString('pt-BR')
  });
  KBSStore.saveDB(db);
  e.target.reset();
  renderAll();
});

function printRecordDocument(recId, docType) {
  const { records } = getTenantData();
  const rec = records.find(r => r.id === recId);
  if (!rec) return;
  const person = findPersonByArea(rec.area || 'medical', rec.patientId);
  const content = docType === 'certificate' ? rec.certificate : (rec.prescription || rec.notes);
  const title = docType === 'certificate' ? 'ATESTADO / DECLARAÇÃO' : 'RECEITUÁRIO / PRESCRIÇÃO';

  document.getElementById('printArea').innerHTML = `
    <div style="border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 16px;">
      <h2 style="margin:0;">${tenant.unitName}</h2>
      <div>${tenant.cnpj ? 'CNPJ: ' + tenant.cnpj + ' | ' : ''}${tenant.address || ''}</div>
    </div>
    <h3 style="text-align:center;">${title}</h3>
    <p><strong>Nome:</strong> ${person ? person.name : '-'}</p>
    <p><strong>Data:</strong> ${rec.createdAt}</p>
    <div style="white-space: pre-line; margin: 20px 0; padding: 12px; border: 1px solid #ccc;">${content || 'Sem conteúdo registrado.'}</div>
    <div style="margin-top: 48px; text-align: center;">
      _________________________________________<br/>
      <strong>${rec.authorName}</strong>
    </div>
  `;
  window.print();
}

function sendPrescriptionWhatsApp(recId) {
  const { records } = getTenantData();
  const rec = records.find(r => r.id === recId);
  if (!rec) return;
  const person = findPersonByArea(rec.area || 'medical', rec.patientId);
  if (!person) return;
  const msg = `*${tenant.unitName}* — Orientação / Receita para *${person.name}*:\n\n${rec.prescription || rec.notes}\n\nProfissional: ${rec.authorName}`;
  KBSWhatsApp.sendMessage(tenant.id, person.whatsapp, msg);
}

// EXAMES
document.getElementById('formExam').addEventListener('submit', (e) => {
  e.preventDefault();
  const targetId = document.getElementById('exTarget').value;
  if (!targetId) return;
  const db = KBSStore.getDB();
  db.exams.unshift({
    id: KBSStore.uid('ex'),
    tenantId: tenant.id,
    area: document.getElementById('exArea').value,
    patientId: targetId,
    name: document.getElementById('exName').value.trim(),
    status: document.getElementById('exStatus').value,
    result: document.getElementById('exResult').value.trim(),
    createdAt: new Date().toLocaleDateString('pt-BR')
  });
  KBSStore.saveDB(db);
  e.target.reset();
  renderAll();
});

function sendExamWhatsApp(exId) {
  const { exams } = getTenantData();
  const ex = exams.find(item => item.id === exId);
  if (!ex) return;
  const person = findPersonByArea(ex.area || 'medical', ex.patientId);
  if (!person) return;
  const msg = `*${tenant.unitName}* — Exame *${ex.name}* de *${person.name}*: Status *${ex.status}*${ex.result ? '\n' + ex.result : ''}`;
  KBSWhatsApp.sendMessage(tenant.id, person.whatsapp, msg);
}

// VACINAS
document.getElementById('formVaccine').addEventListener('submit', (e) => {
  e.preventDefault();
  const targetId = document.getElementById('vacTarget').value;
  if (!targetId) return;
  const db = KBSStore.getDB();
  db.vaccines.unshift({
    id: KBSStore.uid('vac'),
    tenantId: tenant.id,
    area: document.getElementById('vacArea').value,
    patientId: targetId,
    name: document.getElementById('vacName').value.trim(),
    batch: document.getElementById('vacBatch').value.trim(),
    nextDate: document.getElementById('vacNextDate').value
  });
  KBSStore.saveDB(db);
  e.target.reset();
  renderAll();
});

function sendVaccineReminder(vacId) {
  const { vaccines } = getTenantData();
  const vac = vaccines.find(v => v.id === vacId);
  if (!vac) return;
  const person = findPersonByArea(vac.area || 'veterinary', vac.patientId);
  if (!person) return;
  const msg = `Olá! Lembrete de *${vac.name}* para *${person.name}* em *${vac.nextDate}* na *${tenant.unitName}*.`;
  KBSWhatsApp.sendMessage(tenant.id, person.whatsapp, msg);
}

// LEITOS / BAIAS
function toggleBed(bedId) {
  const { db, medicalPatients, vetPets } = getTenantData();
  const bed = db.beds.find(b => b.id === bedId);
  if (!bed) return;
  if (bed.patientId) {
    if (confirm('Liberar leito/baia?')) {
      bed.patientId = null;
      bed.area = null;
      bed.notes = '';
    }
  } else {
    const area = prompt('Digite 1 para Clínica Médica ou 2 para Clínica Veterinária:') === '2' ? 'veterinary' : 'medical';
    const list = area === 'veterinary' ? vetPets : medicalPatients;
    if (!list.length) {
      alert('Nenhum registro encontrado nessa área.');
      return;
    }
    const picked = list[parseInt(prompt(list.map((it, i) => `${i + 1} - ${it.name}`).join('\n')), 10) - 1];
    if (picked) {
      bed.patientId = picked.id;
      bed.area = area;
      bed.notes = prompt('Observação / Prescrição de internação:') || 'Em acompanhamento';
    }
  }
  KBSStore.saveDB(db);
  renderAll();
}

// ESTOQUE, FINANCEIRO & REPASSE
document.getElementById('formInventory').addEventListener('submit', (e) => {
  e.preventDefault();
  const db = KBSStore.getDB();
  db.inventory.push({
    id: KBSStore.uid('inv'),
    tenantId: tenant.id,
    name: document.getElementById('invName').value.trim(),
    qty: parseInt(document.getElementById('invQty').value, 10) || 0,
    expiry: document.getElementById('invExpiry').value || '-'
  });
  KBSStore.saveDB(db);
  e.target.reset();
  renderAll();
});

function consumeInventory(invId) {
  const db = KBSStore.getDB();
  const item = db.inventory.find(i => i.id === invId);
  if (item && item.qty > 0) {
    item.qty -= 1;
    KBSStore.saveDB(db);
    renderAll();
  }
}

document.getElementById('formFinance').addEventListener('submit', (e) => {
  e.preventDefault();
  const db = KBSStore.getDB();
  db.financial.unshift({
    id: KBSStore.uid('fin'),
    tenantId: tenant.id,
    desc: document.getElementById('finDesc').value.trim(),
    type: document.getElementById('finType').value,
    amount: parseFloat(document.getElementById('finAmount').value) || 0,
    practitionerId: document.getElementById('finPractitioner').value || null
  });
  KBSStore.saveDB(db);
  e.target.reset();
  renderAll();
});

document.getElementById('formUser').addEventListener('submit', (e) => {
  e.preventDefault();
  const db = KBSStore.getDB();
  db.users.push({
    id: KBSStore.uid('usr'),
    tenantId: tenant.id,
    name: document.getElementById('usrName').value.trim(),
    role: document.getElementById('usrRole').value,
    council: document.getElementById('usrCouncil').value.trim(),
    commissionPercent: parseFloat(document.getElementById('usrCommission').value) || 0,
    email: document.getElementById('usrEmail').value.trim().toLowerCase(),
    password: document.getElementById('usrPassword').value
  });
  KBSStore.saveDB(db);
  e.target.reset();
  alert('Profissional salvo.');
  renderAll();
});

document.getElementById('formWhatsapp').addEventListener('submit', (e) => {
  e.preventDefault();
  const db = KBSStore.getDB();
  db.whatsappSettings[tenant.id] = {
    endpoint: document.getElementById('waEndpoint').value.trim(),
    token: document.getElementById('waToken').value.trim(),
    phone: document.getElementById('waPhone').value.trim()
  };
  KBSStore.saveDB(db);
  alert('Configuração de WhatsApp salva.');
});

function exportBackupJSON() {
  const blob = new Blob([JSON.stringify(KBSStore.getDB(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `kbs-backup-${tenant.id}.json`;
  a.click();
}

function importBackupJSON(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      KBSStore.saveDB(parsed);
      alert('Backup restaurado com sucesso.');
      renderAll();
    } catch {
      alert('Arquivo JSON inválido.');
    }
  };
  reader.readAsText(file);
}

function renderAll() {
  const { medicalPatients, vetPets, users, appointments, records, exams, vaccines, beds, inventory, financial, wa } = getTenantData();

  populateAppointmentTargets();
  populateRecordTargets();
  populateExamTargets();
  populateVaccineTargets();

  const userOptions = users.map(u => `<option value="${u.id}">${u.name} (${u.council || u.role})</option>`).join('');
  document.getElementById('agPractitioner').innerHTML = userOptions;
  document.getElementById('finPractitioner').innerHTML = '<option value="">Sem vínculo profissional</option>' + userOptions;

  document.getElementById('triAppointment').innerHTML = appointments.length
    ? appointments.map(a => {
        const person = findPersonByArea(a.area || 'medical', a.patientId);
        return `<option value="${a.id}">${person ? person.name : 'Atendimento'} — ${a.type} (${a.status})</option>`;
      }).join('')
    : '<option value="">Nenhum atendimento agendado</option>';

  const occupiedBeds = beds.filter(b => b.patientId).length;
  const balance = financial.reduce((acc, f) => acc + (f.type === 'income' ? f.amount : -f.amount), 0);

  document.getElementById('kpiContainer').innerHTML = `
    <div class="kpi-card"><span>Pacientes (Médica)</span><strong>${medicalPatients.length}</strong></div>
    <div class="kpi-card"><span>Pets (Veterinária)</span><strong>${vetPets.length}</strong></div>
    <div class="kpi-card"><span>Exames</span><strong>${exams.length}</strong></div>
    <div class="kpi-card"><span>Leitos / Baias Ocupados</span><strong>${occupiedBeds} / ${beds.length}</strong></div>
    <div class="kpi-card"><span>Saldo do Caixa</span><strong>R$ ${balance.toFixed(2)}</strong></div>
  `;

  document.getElementById('dashboardQueueList').innerHTML = appointments.length
    ? appointments.map(a => {
        const person = findPersonByArea(a.area || 'medical', a.patientId);
        return `<div style="padding:8px 0; border-bottom:1px solid var(--border); display:flex; justify-content:space-between; gap:8px;">
          <span><strong>${person ? person.name : 'Atendimento'}</strong> (${person ? person.labelArea : ''}) — ${a.type} ${a.triage ? '• ' + a.triage : ''}</span>
          <span class="badge badge-warn">${a.status}</span>
        </div>`;
      }).join('')
    : '<p style="color:var(--muted);">Nenhum atendimento no dia.</p>';

  document.getElementById('agendaTableBody').innerHTML = appointments.map(a => {
    const person = findPersonByArea(a.area || 'medical', a.patientId);
    return `<tr>
      <td>${a.dateTime ? new Date(a.dateTime).toLocaleString('pt-BR') : '-'}</td>
      <td>${person ? person.labelArea : '-'}</td>
      <td>${person ? person.name : '-'}</td>
      <td>${a.type}${a.triage ? `<br><small style="color:#fbbf24;">${a.triage}</small>` : ''}</td>
      <td><span class="badge badge-warn">${a.status}</span></td>
      <td class="actions-cell">
        <button class="btn btn-sm btn-outline" onclick="advanceQueue('${a.id}', 'Na Recepção')">Chegou</button>
        <button class="btn btn-sm btn-warning" onclick="advanceQueue('${a.id}', 'Em Atendimento')">Atender</button>
        <button class="btn btn-sm btn-success" onclick="advanceQueue('${a.id}', 'Finalizado')">Concluir</button>
        <button class="btn btn-sm" onclick="sendAppointmentWhatsApp('${a.id}')">WhatsApp</button>
      </td>
    </tr>`;
  }).join('');

  const qMed = (document.getElementById('searchMedical')?.value || '').toLowerCase();
  const filteredMed = medicalPatients.filter(p =>
    !qMed || [p.name, p.cpf, p.insurance].some(v => (v || '').toLowerCase().includes(qMed))
  );
  document.getElementById('medicalTableBody').innerHTML = filteredMed.map(p => `<tr>
    <td><strong>${p.name}</strong>${p.guardian ? `<br><small style="color:var(--muted);">Resp.: ${p.guardian}</small>` : ''}</td>
    <td>${p.cpf || '-'}</td>
    <td>${p.insurance || 'Particular'}</td>
    <td>${p.allergies ? `<span class="badge badge-danger">${p.allergies}</span>` : '-'}</td>
    <td>${p.whatsapp || '-'}</td>
    <td><button class="btn btn-sm btn-outline" onclick="editMedicalPatient('${p.id}')">Editar</button></td>
  </tr>`).join('');

  const qVet = (document.getElementById('searchVet')?.value || '').toLowerCase();
  const filteredVet = vetPets.filter(p =>
    !qVet || [p.name, p.guardian, p.breed, p.species].some(v => (v || '').toLowerCase().includes(qVet))
  );
  document.getElementById('vetTableBody').innerHTML = filteredVet.map(p => `<tr>
    <td><strong>${p.name}</strong>${p.temperament ? `<br><small style="color:var(--muted);">${p.temperament}</small>` : ''}</td>
    <td>${p.species || '-'} ${p.breed ? '• ' + p.breed : ''}</td>
    <td>${p.weightKg ? p.weightKg + ' kg' : '-'}</td>
    <td>${p.guardian || '-'}</td>
    <td>${p.whatsapp || '-'}</td>
    <td><button class="btn btn-sm btn-outline" onclick="editVetPet('${p.id}')">Editar</button></td>
  </tr>`).join('');

  document.getElementById('recordsHistoryList').innerHTML = records.map(r => {
    const person = findPersonByArea(r.area || 'medical', r.patientId);
    return `<div style="border:1px solid var(--border); border-radius:10px; padding:12px; margin-bottom:10px;">
      <div style="display:flex; justify-content:space-between; margin-bottom:6px; gap:8px;">
        <strong>${person ? person.name : 'Registro'} <span class="badge ${r.area === 'veterinary' ? 'badge-vet' : 'badge-medical'}">${person ? person.labelArea : ''}</span></strong>
        <small style="color:var(--muted);">${r.createdAt} — ${r.authorName}</small>
      </div>
      ${r.vitals ? `<div style="font-size:0.82rem; color:#fbbf24; margin-bottom:6px;">Sinais Vitais: ${r.vitals}</div>` : ''}
      <p style="margin:6px 0; white-space:pre-line;">${r.notes}</p>
      ${r.prescription ? `<pre style="background:var(--bg); padding:8px; border-radius:8px; white-space:pre-wrap;">${r.prescription}</pre>` : ''}
      ${r.certificate ? `<div style="font-size:0.84rem; color:#93c5fd; margin-bottom:8px;">Atestado: ${r.certificate}</div>` : ''}
      <div class="actions-cell">
        <button class="btn btn-sm" onclick="sendPrescriptionWhatsApp('${r.id}')">Enviar Receita WhatsApp</button>
        <button class="btn btn-sm btn-outline" onclick="printRecordDocument('${r.id}', 'prescription')">Imprimir Receita</button>
        ${r.certificate ? `<button class="btn btn-sm btn-outline" onclick="printRecordDocument('${r.id}', 'certificate')">Imprimir Atestado</button>` : ''}
      </div>
    </div>`;
  }).join('');

  document.getElementById('examsTableBody').innerHTML = exams.map(ex => {
    const person = findPersonByArea(ex.area || 'medical', ex.patientId);
    return `<tr>
      <td>${person ? person.labelArea : '-'}</td>
      <td>${person ? person.name : '-'}</td>
      <td>${ex.name}</td>
      <td><span class="badge ${ex.status === 'Laudo Pronto' ? 'badge-ok' : 'badge-warn'}">${ex.status}</span></td>
      <td>${ex.result || '-'}</td>
      <td><button class="btn btn-sm" onclick="sendExamWhatsApp('${ex.id}')">WhatsApp</button></td>
    </tr>`;
  }).join('');

  document.getElementById('vaccinesTableBody').innerHTML = vaccines.map(v => {
    const person = findPersonByArea(v.area || 'veterinary', v.patientId);
    return `<tr>
      <td>${person ? person.labelArea : '-'}</td>
      <td>${person ? person.name : '-'}</td>
      <td>${v.name}${v.batch ? ' (' + v.batch + ')' : ''}</td>
      <td>${v.nextDate}</td>
      <td><button class="btn btn-sm" onclick="sendVaccineReminder('${v.id}')">WhatsApp</button></td>
    </tr>`;
  }).join('');

  document.getElementById('bedsGrid').innerHTML = beds.map(b => {
    const person = b.patientId ? findPersonByArea(b.area || 'medical', b.patientId) : null;
    return `<div class="bed-card ${person ? 'occupied' : ''}">
      <strong>${b.name}</strong> <small style="color:var(--muted);">(${b.type})</small>
      <p style="margin:8px 0;">${person ? `Ocupado por: <strong>${person.name}</strong> (${person.labelArea})<br><small>${b.notes}</small>` : '<span style="color:#4ade80;">Livre</span>'}</p>
      <button class="btn btn-sm ${person ? 'btn-danger' : 'btn-outline'}" onclick="toggleBed('${b.id}')">${person ? 'Liberar' : 'Ocupar'}</button>
    </div>`;
  }).join('');

  document.getElementById('inventoryTableBody').innerHTML = inventory.map(i => `<tr>
    <td>${i.name}</td><td>${i.qty}</td><td>${i.expiry}</td>
    <td><button class="btn btn-sm btn-outline" onclick="consumeInventory('${i.id}')">-1</button></td>
  </tr>`).join('');

  let totalCommissions = 0;
  document.getElementById('financeTableBody').innerHTML = financial.map(f => {
    const prof = users.find(u => u.id === f.practitionerId);
    const pct = prof ? parseFloat(prof.commissionPercent || 0) : 0;
    const repasse = f.type === 'income' && pct > 0 ? (f.amount * pct) / 100 : 0;
    totalCommissions += repasse;
    return `<tr>
      <td>${f.desc}${prof ? `<br><small style="color:var(--muted);">${prof.name}</small>` : ''}</td>
      <td><span class="badge ${f.type === 'income' ? 'badge-ok' : 'badge-warn'}">${f.type === 'income' ? 'Entrada' : 'Saída'}</span></td>
      <td>R$ ${f.amount.toFixed(2)}</td>
      <td>${repasse > 0 ? 'R$ ' + repasse.toFixed(2) : '-'}</td>
    </tr>`;
  }).join('');

  document.getElementById('commissionSummary').textContent = `Total acumulado de repasses / comissões calculados: R$ ${totalCommissions.toFixed(2)}`;

  document.getElementById('waEndpoint').value = wa.endpoint || '';
  document.getElementById('waToken').value = wa.token || '';
  document.getElementById('waPhone').value = wa.phone || tenant.whatsapp || '';
}

renderAll();
