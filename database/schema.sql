create extension if not exists "pgcrypto";

create table if not exists tenants (
  id uuid primary key default gen_random_uuid(),
  company_brand text not null default 'KBS',
  unit_name text not null,
  document_cnpj text,
  phone_whatsapp text,
  address_line text,
  city text,
  state text,
  operation_mode text not null check (operation_mode in ('medical', 'veterinary', 'both')),
  has_inpatient boolean not null default false,
  status text not null default 'active' check (status in ('trial', 'active', 'suspended')),
  created_at timestamptz not null default now()
);

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  auth_user_id uuid unique,
  full_name text not null,
  email text not null,
  role text not null check (role in ('admin', 'reception', 'nursing', 'practitioner', 'pharmacy')),
  professional_council text,
  council_number text,
  commission_percent numeric(5,2) default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (tenant_id, email)
);

create table if not exists guardians (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  full_name text not null,
  cpf text,
  phone_whatsapp text,
  email text,
  address_line text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists patients (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  guardian_id uuid references guardians(id) on delete set null,
  patient_type text not null check (patient_type in ('human', 'pet')),
  name text not null,
  birth_date date,
  sex text check (sex in ('M', 'F', 'other')),
  weight_kg numeric(6,2),
  cpf text,
  cns text,
  blood_type text,
  allergies text,
  insurance_name text,
  species text,
  breed text,
  coat_color text,
  neutered boolean,
  microchip_code text,
  temperament text,
  created_at timestamptz not null default now()
);

create table if not exists rooms_or_beds (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  name text not null,
  resource_type text not null check (resource_type in ('consulting_room', 'exam_room', 'surgery', 'ward_bed')),
  is_occupied boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists appointments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  practitioner_id uuid references users(id) on delete set null,
  room_id uuid references rooms_or_beds(id) on delete set null,
  scheduled_at timestamptz not null,
  duration_minutes int not null default 30,
  visit_type text not null check (visit_type in ('first_visit', 'return_visit', 'exam', 'procedure_surgery', 'vaccination', 'inpatient')),
  queue_status text not null default 'scheduled' check (
    queue_status in ('scheduled', 'confirmed', 'waiting_room', 'triage', 'in_service', 'hospitalized', 'finished', 'canceled')
  ),
  chief_complaint text,
  created_at timestamptz not null default now()
);

create table if not exists medical_records (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  appointment_id uuid references appointments(id) on delete set null,
  author_id uuid not null references users(id),
  record_type text not null check (record_type in ('anamnesis', 'evolution', 'triage', 'prescription', 'vaccine', 'addendum')),
  vital_signs jsonb default '{}'::jsonb,
  clinical_notes text not null,
  prescription_data jsonb default '[]'::jsonb,
  is_signed boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists whatsapp_settings (
  tenant_id uuid primary key references tenants(id) on delete cascade,
  provider_type text not null default 'webhook_custom',
  instance_or_phone text,
  api_endpoint text,
  notify_confirmation boolean not null default true,
  notify_reminder_24h boolean not null default true,
  notify_return_vaccine boolean not null default true,
  updated_at timestamptz not null default now()
);
