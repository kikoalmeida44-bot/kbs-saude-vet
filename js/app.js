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
  const medicalPatients = allPatients.filter(p => p.type === 'human');
  const vetPets = allPatients.filter(p => p.type === 'pet');

  return {
    db,
    medicalPatients,
    vetPets,
    users: db.users.filter(u => u.tenantId === tid),
    appointments: db.appointments.filter(a => a.tenantId === tid),
    records: db.records.filter(r => r.tenantId === tid),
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
    return pet ? { name: pet.name, contactName: pet.guardian, whatsapp: pet.whatsapp, weightKg: pet.weightKg, labelArea: 'Veterinária' } : null;
  }
  const pat = medicalPatients.find(p => p.id === id);
  return pat ? { name: pat.name, contactName: pat.guardian, whatsapp: pat.whatsapp, weightKg: pat.weightKg, labelArea: 'Médica' } : null;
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

function populateAppointmentTargets() {
  populateSelectForArea('agArea', 'agTarget', 'lblAgTarget', 'Paciente', 'Pet');
}

function populateRecordTargets() {
  populateSelectForArea('recArea', 'recTarget', 'lblRecTarget', 'Paciente', 'Pet');
  updateDoseCalculator();
}

function populateVaccineTargets() {
  populateSelectForArea('vacArea', 'vacTarget', 'lblVacTarget', 'Paciente', 'Pet');
}

// CALCULADORA MG/KG
function updateDoseCalculator() {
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
  if (conc > 0) {
    const units = (totalMg / conc).toFixed(2);
    document.getElementById('calcResult').value = `${totalMg} mg (${units} ml/unid p/ ${weight}kg)`;
  } else {
    document.getElementById('calcResult').value = `${totalMg} mg (p/ ${weight}kg)`;
  }
}

function appendCalculatedDose() {
  const med = document.getElementById('calcMedName').value.trim() || 'Medicamento';
  const res = document.getElementById('calcResult').value;
  if (!res || res.includes('Informe') || res.includes('Sem peso')) return;
  const box = document.getElementById('recPrescription');
  box.value += (box.value ? '\n' : '') + `• ${med}: ${res}`;
}

// CADASTRO PACIENTE MÉDICO
document.getElementById('formMedicalPatient').addEventListener('submit', (e) => {
  e.preventDefault();
  const db = KBSStore.getDB();
  db.patients.push({
    id: KBSStore.uid('pat'),
    tenantId: tenant.id,
    type: 'human',
    name: document.getElementById('medName').value.trim(),
    cpf: document.getElementById('medCpf').value.trim(),
    whatsapp: document.getElementById('medWhatsapp').value.trim(),
    insurance: document.getElementById('medInsurance').value.trim() || 'Particular',
    weightKg: document.getElementById('medWeight').value,
    allergies: document.getElementById('medAllergies').value.trim(),
    guardian: document.getElementById('medGuardian').value.trim()
  });
  KBSStore.saveDB(db);
  e.target.reset();
  renderAll();
});

// CADASTRO TUTOR & PET VETERINÁRIO
document.getElementById('formVetPet').addEventListener('submit', (e) => {
  e.preventDefault();
  const db = KBSStore.getDB();
  db.patients.push({
    id: KBSStore.uid('pet'),
    tenantId: tenant.id,
    type: 'pet',
    name: document.getElementById('vetPetName').value.trim(),
    guardian: document.getElementById('vetTutorName').value.trim(),
    whatsapp: document.getElementById('vetWhatsapp').value.trim(),
    species: document.getElementById('vetSpecies').value,
    breed: document.getElementById('vetBreed').value.trim(),
    weightKg: document.getElementById('vetWeight').value,
    temperament: document.getElementById('vetTemperament').value.trim()
  });
  KBSStore.saveDB(db);
  e.target.reset();
  renderAll();
});

// AGENDA
document.getElementById('formAppointment').addEventListener('submit', (e) => {
  e.preventDefault();
  const targetId = document.getElementById('agTarget').value;
  if (!targetId) {
    alert('Cadastre primeiro na Clínica Médica ou Veterinária.');
    return;
  }
  const db = KBSStore.getDB();
  db.appointments.push({
    id: KBSStore.uid('ag'),
    tenantId: tenant.id,
    area: document.getElementById('agArea').value,
    patientId: targetId,
    practitionerId: document.getElementById('agPractitioner').value,
    type: document.getElementById('agType').value,
    dateTime: document.getElementById('agDateTime').value,
    complaint: document.getElementById('agComplaint').value.trim(),
    status: 'Agendado'
  });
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
  const msg = `Olá${person.contactName ? ' ' + person.contactName : ''}! Lembrete de ${ag.type} para *${person.name}* na *${tenant.unitName}* em ${dt}.`;
  KBSWhatsApp.sendMessage(tenant.id, person.whatsapp, msg);
}

// PRONTUÁRIO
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
    createdAt: new Date().toLocaleString('pt-BR')
  });
  KBSStore.saveDB(db);
  e.target.reset();
  renderAll();
});

function sendPrescriptionWhatsApp(recId) {
  const { records } = getTenantData();
  const rec = records.find(r => r.id === recId);
  if (!rec) return;
  const person = findPersonByArea(rec.area || 'medical', rec.patientId);
  if (!person) return;
  const msg = `*${tenant.unitName}* — Receita para *${person.name}*:\n\n${rec.prescription || rec.notes}\n\nProfissional: ${rec.authorName}`;
  KBSWhatsApp.sendMessage(tenant.id, person.whatsapp, msg);
}

// VACINAS / RETORNOS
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
  const msg = `Olá! A próxima data de *${vac.name}* para *${person.name}* é *${vac.nextDate}* na *${tenant.unitName}*.`;
  KBSWhatsApp.sendMessage(tenant.id, person.whatsapp, msg);
}

// INTERNAÇÃO / LEITOS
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
    const areaChoice = prompt('Digite 1 para Clínica Médica ou 2 para Clínica Veterinária:');
    const area = areaChoice === '2' ? 'veterinary' : 'medical';
    const list = area === 'veterinary' ? vetPets : medicalPatients;
    if (!list.length) {
      alert('Nenhum registro encontrado nessa área.');
      return;
    }
    const textList = list.map((item, idx) => `${idx + 1} - ${item.name}`).join('\n');
    const picked = list[parseInt(prompt(`Escolha o número:\n${textList}`), 10) - 1];
    if (picked) {
      bed.patientId = picked.id;
      bed.area = area;
      bed.notes = prompt('Observação / Medicação:') || 'Em acompanhamento';
    }
  }
  KBSStore.saveDB(db);
  renderAll();
}

// ESTOQUE, FINANCEIRO, EQUIPE & WHATSAPP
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
    amount: parseFloat(document.getElementById('finAmount').value) || 0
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
    email: document.getElementById('usrEmail').value.trim().toLowerCase(),
    password: document.getElementById('usrPassword').value
  });
  KBSStore.saveDB(db);
  e.target.reset();
  alert('Profissional adicionado.');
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

function renderAll() {
  const { medicalPatients, vetPets, users, appointments, records, vaccines, beds, inventory, financial, wa } = getTenantData();

  populateAppointmentTargets();
  populateRecordTargets();
  populateVaccineTargets();

  document.getElementById('agPractitioner').innerHTML = users
    .map(u => `<option value="${u.id}">${u.name} (${u.council || u.role})</option>`).join('');

  const occupiedBeds = beds.filter(b => b.patientId).length;
  const balance = financial.reduce((acc, f) => acc + (f.type === 'income' ? f.amount : -f.amount), 0);
  document.getElementById('kpiContainer').innerHTML = `
    <div class="kpi-card"><span>Pacientes (Médica)</span><strong>${medicalPatients.length}</strong></div>
    <div class="kpi-card"><span>Pets (Veterinária)</span><strong>${vetPets.length}</strong></div>
    <div class="kpi-card"><span>Leitos / Baias Ocupados</span><strong>${occupiedBeds} / ${beds.length}</strong></div>
    <div class="kpi-card"><span>Saldo Financeiro</span><strong>R$ ${balance.toFixed(2)}</strong></div>
  `;

  document.getElementById('dashboardQueueList').innerHTML = appointments.length
    ? appointments.map(a => {
        const person = findPersonByArea(a.area || 'medical', a.patientId);
        return `<div style="padding:8px 0; border-bottom:1px solid var(--border); display:flex; justify-content:space-between;">
          <span><strong>${person ? person.name : 'Atendimento'}</strong> (${person ? person.labelArea : ''}) — ${a.type}</span>
          <span class="badge badge-warn">${a.status}</span>
        </div>`;
      }).join('')
    : '<p style="color:var(--muted);">Nenhum atendimento na fila.</p>';

  document.getElementById('agendaTableBody').innerHTML = appointments.map(a => {
    const person = findPersonByArea(a.area || 'medical', a.patientId);
    return `<tr>
      <td>${a.dateTime ? new Date(a.dateTime).toLocaleString('pt-BR') : '-'}</td>
      <td>${person ? person.labelArea : '-'}</td>
      <td>${person ? person.name : '-'}</td>
      <td>${a.type}</td>
      <td><span class="badge badge-warn">${a.status}</span></td>
      <td>
        <button class="btn btn-sm btn-outline" onclick="advanceQueue('${a.id}', 'Na Recepção')">Chegou</button>
        <button class="btn btn-sm btn-warning" onclick="advanceQueue('${a.id}', 'Em Atendimento')">Atender</button>
        <button class="btn btn-sm btn-success" onclick="advanceQueue('${a.id}', 'Finalizado')">Concluir</button>
        <button class="btn btn-sm" onclick="sendAppointmentWhatsApp('${a.id}')">WhatsApp</button>
      </td>
    </tr>`;
  }).join('');

  document.getElementById('medicalTableBody').innerHTML = medicalPatients.map(p => `<tr>
    <td><strong>${p.name}</strong>${p.guardian ? `<br><small style="color:var(--muted);">Resp.: ${p.guardian}</small>` : ''}</td>
    <td>${p.cpf || '-'}</td>
    <td>${p.insurance || 'Particular'}</td>
    <td>${p.allergies || '-'}</td>
    <td>${p.whatsapp || '-'}</td>
  </tr>`).join('');

  document.getElementById('vetTableBody').innerHTML = vetPets.map(p => `<tr>
    <td><strong>${p.name}</strong>${p.temperament ? `<br><small style="color:var(--muted);">${p.temperament}</small>` : ''}</td>
    <td>${p.species || '-'} ${p.breed ? '• ' + p.breed : ''}</td>
    <td>${p.weightKg ? p.weightKg + ' kg' : '-'}</td>
    <td>${p.guardian || '-'}</td>
    <td>${p.whatsapp || '-'}</td>
  </tr>`).join('');

  document.getElementById('recordsHistoryList').innerHTML = records.map(r => {
    const person = findPersonByArea(r.area || 'medical', r.patientId);
    return `<div style="border:1px solid var(--border); border-radius:10px; padding:12px; margin-bottom:10px;">
      <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
        <strong>${person ? person.name : 'Registro'} <span class="badge ${r.area === 'veterinary' ? 'badge-vet' : 'badge-medical'}">${person ? person.labelArea : ''}</span></strong>
        <small style="color:var(--muted);">${r.createdAt} — ${r.authorName}</small>
      </div>
      ${r.vitals ? `<div style="font-size:0.82rem; color:#fbbf24; margin-bottom:6px;">Sinais Vitais: ${r.vitals}</div>` : ''}
      <p style="margin:6px 0; white-space:pre-line;">${r.notes}</p>
      ${r.prescription ? `<pre style="background:var(--bg); padding:8px; border-radius:8px; white-space:pre-wrap;">${r.prescription}</pre>
      <button class="btn btn-sm" onclick="sendPrescriptionWhatsApp('${r.id}')">Enviar Receita no WhatsApp</button>` : ''}
    </div>`;
  }).join('');

  document.getElementById('vaccinesTableBody').innerHTML = vaccines.map(v => {
    const person = findPersonByArea(v.area || 'veterinary', v.patientId);
    return `<tr>
      <td>${person ? person.labelArea : '-'}</td>
      <td>${person ? person.name : '-'}</td>
      <td>${v.name}</td>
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

  document.getElementById('financeTableBody').innerHTML = financial.map(f => `<tr>
    <td>${f.desc}</td>
    <td><span class="badge ${f.type === 'income' ? 'badge-ok' : 'badge-warn'}">${f.type === 'income' ? 'Entrada' : 'Saída'}</span></td>
    <td>R$ ${f.amount.toFixed(2)}</td>
  </tr>`).join('');

  document.getElementById('waEndpoint').value = wa.endpoint || '';
  document.getElementById('waToken').value = wa.token || '';
  document.getElementById('waPhone').value = wa.phone || tenant.whatsapp || '';
}

renderAll();
