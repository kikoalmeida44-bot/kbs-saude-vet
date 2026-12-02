SET NAMES utf8mb4;
SET time_zone = '+00:00';

-- 1. Unidades (Clinicas Medicas, Pequenos Hospitais e Veterinarias)
CREATE TABLE IF NOT EXISTS `tenants` (
  `id` CHAR(36) NOT NULL,
  `company_brand` VARCHAR(50) NOT NULL DEFAULT 'KBS',
  `unit_name` VARCHAR(180) NOT NULL,
  `document_cnpj` VARCHAR(30) NULL,
  `phone_whatsapp` VARCHAR(30) NULL,
  `address_line` VARCHAR(255) NULL,
  `city` VARCHAR(120) NULL,
  `state` VARCHAR(60) NULL,
  `operation_mode` VARCHAR(20) NOT NULL,
  `has_inpatient` TINYINT(1) NOT NULL DEFAULT 0,
  `status` VARCHAR(20) NOT NULL DEFAULT 'active',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  CONSTRAINT `chk_tenants_mode` CHECK (`operation_mode` IN ('medical', 'veterinary', 'both')),
  CONSTRAINT `chk_tenants_status` CHECK (`status` IN ('trial', 'active', 'suspended'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Usuarios e Profissionais da Unidade
CREATE TABLE IF NOT EXISTS `users` (
  `id` CHAR(36) NOT NULL,
  `tenant_id` CHAR(36) NOT NULL,
  `auth_user_id` CHAR(36) NULL,
  `full_name` VARCHAR(180) NOT NULL,
  `email` VARCHAR(180) NOT NULL,
  `role` VARCHAR(30) NOT NULL,
  `professional_council` VARCHAR(40) NULL,
  `council_number` VARCHAR(60) NULL,
  `commission_percent` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_tenant_email` (`tenant_id`, `email`),
  UNIQUE KEY `uq_users_auth_user_id` (`auth_user_id`),
  KEY `idx_users_tenant_id` (`tenant_id`),
  CONSTRAINT `fk_users_tenant` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE,
  CONSTRAINT `chk_users_role` CHECK (`role` IN ('admin', 'reception', 'nursing', 'practitioner', 'pharmacy'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Tutores ou Responsaveis Financeiros / Legais
CREATE TABLE IF NOT EXISTS `guardians` (
  `id` CHAR(36) NOT NULL,
  `tenant_id` CHAR(36) NOT NULL,
  `full_name` VARCHAR(180) NOT NULL,
  `cpf` VARCHAR(25) NULL,
  `phone_whatsapp` VARCHAR(30) NULL,
  `email` VARCHAR(180) NULL,
  `address_line` VARCHAR(255) NULL,
  `notes` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_guardians_tenant_id` (`tenant_id`),
  CONSTRAINT `fk_guardians_tenant` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Pacientes Humanos e Pets
CREATE TABLE IF NOT EXISTS `patients` (
  `id` CHAR(36) NOT NULL,
  `tenant_id` CHAR(36) NOT NULL,
  `guardian_id` CHAR(36) NULL,
  `patient_type` VARCHAR(20) NOT NULL,
  `name` VARCHAR(180) NOT NULL,
  `birth_date` DATE NULL,
  `sex` VARCHAR(10) NULL,
  `weight_kg` DECIMAL(6,2) NULL,
  `cpf` VARCHAR(25) NULL,
  `cns` VARCHAR(40) NULL,
  `blood_type` VARCHAR(10) NULL,
  `allergies` TEXT NULL,
  `insurance_name` VARCHAR(120) NULL,
  `species` VARCHAR(80) NULL,
  `breed` VARCHAR(100) NULL,
  `coat_color` VARCHAR(80) NULL,
  `neutered` TINYINT(1) NULL,
  `microchip_code` VARCHAR(100) NULL,
  `temperament` VARCHAR(120) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_patients_tenant_id` (`tenant_id`),
  KEY `idx_patients_guardian_id` (`guardian_id`),
  CONSTRAINT `fk_patients_tenant` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_patients_guardian` FOREIGN KEY (`guardian_id`) REFERENCES `guardians` (`id`) ON DELETE SET NULL,
  CONSTRAINT `chk_patients_type` CHECK (`patient_type` IN ('human', 'pet')),
  CONSTRAINT `chk_patients_sex` CHECK (`sex` IS NULL OR `sex` IN ('M', 'F', 'other'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Salas, Consultorios, Cirurgia ou Leitos / Baias
CREATE TABLE IF NOT EXISTS `rooms_or_beds` (
  `id` CHAR(36) NOT NULL,
  `tenant_id` CHAR(36) NOT NULL,
  `name` VARCHAR(140) NOT NULL,
  `resource_type` VARCHAR(30) NOT NULL,
  `is_occupied` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_rooms_beds_tenant_id` (`tenant_id`),
  CONSTRAINT `fk_rooms_beds_tenant` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE,
  CONSTRAINT `chk_rooms_beds_type` CHECK (`resource_type` IN ('consulting_room', 'exam_room', 'surgery', 'ward_bed'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Agenda e Fila de Atendimento
CREATE TABLE IF NOT EXISTS `appointments` (
  `id` CHAR(36) NOT NULL,
  `tenant_id` CHAR(36) NOT NULL,
  `patient_id` CHAR(36) NOT NULL,
  `practitioner_id` CHAR(36) NULL,
  `room_id` CHAR(36) NULL,
  `scheduled_at` DATETIME NOT NULL,
  `duration_minutes` INT NOT NULL DEFAULT 30,
  `visit_type` VARCHAR(30) NOT NULL,
  `queue_status` VARCHAR(30) NOT NULL DEFAULT 'scheduled',
  `chief_complaint` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_appointments_tenant_id` (`tenant_id`),
  KEY `idx_appointments_patient_id` (`patient_id`),
  KEY `idx_appointments_practitioner_id` (`practitioner_id`),
  KEY `idx_appointments_room_id` (`room_id`),
  CONSTRAINT `fk_appointments_tenant` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_appointments_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_appointments_practitioner` FOREIGN KEY (`practitioner_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_appointments_room` FOREIGN KEY (`room_id`) REFERENCES `rooms_or_beds` (`id`) ON DELETE SET NULL,
  CONSTRAINT `chk_appointments_visit_type` CHECK (`visit_type` IN ('first_visit', 'return_visit', 'exam', 'procedure_surgery', 'vaccination', 'inpatient')),
  CONSTRAINT `chk_appointments_queue_status` CHECK (`queue_status` IN ('scheduled', 'confirmed', 'waiting_room', 'triage', 'in_service', 'hospitalized', 'finished', 'canceled'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Prontuario Eletronico
CREATE TABLE IF NOT EXISTS `medical_records` (
  `id` CHAR(36) NOT NULL,
  `tenant_id` CHAR(36) NOT NULL,
  `patient_id` CHAR(36) NOT NULL,
  `appointment_id` CHAR(36) NULL,
  `author_id` CHAR(36) NOT NULL,
  `record_type` VARCHAR(30) NOT NULL,
  `vital_signs` JSON NULL,
  `clinical_notes` LONGTEXT NOT NULL,
  `prescription_data` JSON NULL,
  `is_signed` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_records_tenant_id` (`tenant_id`),
  KEY `idx_records_patient_id` (`patient_id`),
  KEY `idx_records_appointment_id` (`appointment_id`),
  KEY `idx_records_author_id` (`author_id`),
  CONSTRAINT `fk_records_tenant` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_records_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_records_appointment` FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_records_author` FOREIGN KEY (`author_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Configuracao de WhatsApp por Unidade
CREATE TABLE IF NOT EXISTS `whatsapp_settings` (
  `tenant_id` CHAR(36) NOT NULL,
  `provider_type` VARCHAR(60) NOT NULL DEFAULT 'webhook_custom',
  `instance_or_phone` VARCHAR(80) NULL,
  `api_endpoint` VARCHAR(255) NULL,
  `notify_confirmation` TINYINT(1) NOT NULL DEFAULT 1,
  `notify_reminder_24h` TINYINT(1) NOT NULL DEFAULT 1,
  `notify_return_vaccine` TINYINT(1) NOT NULL DEFAULT 1,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`tenant_id`),
  CONSTRAINT `fk_whatsapp_tenant` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
