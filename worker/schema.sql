-- Classroom mode (Cloudflare D1), shared by nine apps.
-- ectd_ tables: eCTD Dossier Builder. vc_ tables: Variations Classifier. lw_ tables: Labelling Workbench, cdm_ tables: CDM Query & Edit-Check Console, sdtm_ tables: SDTM Mapping Trainer, pb_ tables: Protocol Builder, pl_ tables: Plain Language Lab, cs_ tables: CSR & Narrative Studio, rg_ tables: Reporting Guideline Navigator, arp_ tables: Aggregate Report Planner (same structure;
-- the "project" column holds the submitted mission case).

CREATE TABLE IF NOT EXISTS ectd_classes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  instructor_name TEXT NOT NULL,
  instructor_email TEXT,
  instructor_key_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ectd_members (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES ectd_classes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT,
  user_id TEXT,
  token_hash TEXT NOT NULL,
  joined_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ectd_members_class ON ectd_members(class_id);

CREATE TABLE IF NOT EXISTS ectd_assignments (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES ectd_classes(id) ON DELETE CASCADE,
  mission_id INTEGER NOT NULL,
  difficulty TEXT NOT NULL,
  due_at TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ectd_assignments_class ON ectd_assignments(class_id);

CREATE TABLE IF NOT EXISTS ectd_submissions (
  id TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL REFERENCES ectd_assignments(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES ectd_members(id) ON DELETE CASCADE,
  submitted_at TEXT NOT NULL,
  score INTEGER NOT NULL,
  verified_score INTEGER,
  axes TEXT,
  counts TEXT,
  checks TEXT,
  project TEXT NOT NULL,
  size INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ectd_submissions_assignment ON ectd_submissions(assignment_id);
CREATE INDEX IF NOT EXISTS ectd_submissions_member ON ectd_submissions(member_id);

CREATE TABLE IF NOT EXISTS ectd_comments (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL REFERENCES ectd_submissions(id) ON DELETE CASCADE,
  author TEXT NOT NULL,
  author_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ectd_comments_submission ON ectd_comments(submission_id);

CREATE TABLE IF NOT EXISTS ectd_reminders (
  assignment_id TEXT NOT NULL,
  member_id TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  PRIMARY KEY (assignment_id, member_id)
);

-- Variations Classifier

CREATE TABLE IF NOT EXISTS vc_classes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  instructor_name TEXT NOT NULL,
  instructor_email TEXT,
  instructor_key_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vc_members (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES vc_classes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT,
  user_id TEXT,
  token_hash TEXT NOT NULL,
  joined_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS vc_members_class ON vc_members(class_id);

CREATE TABLE IF NOT EXISTS vc_assignments (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES vc_classes(id) ON DELETE CASCADE,
  mission_id INTEGER NOT NULL,
  difficulty TEXT NOT NULL,
  due_at TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS vc_assignments_class ON vc_assignments(class_id);

CREATE TABLE IF NOT EXISTS vc_submissions (
  id TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL REFERENCES vc_assignments(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES vc_members(id) ON DELETE CASCADE,
  submitted_at TEXT NOT NULL,
  score INTEGER NOT NULL,
  verified_score INTEGER,
  axes TEXT,
  counts TEXT,
  checks TEXT,
  project TEXT NOT NULL,
  size INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS vc_submissions_assignment ON vc_submissions(assignment_id);
CREATE INDEX IF NOT EXISTS vc_submissions_member ON vc_submissions(member_id);

CREATE TABLE IF NOT EXISTS vc_comments (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL REFERENCES vc_submissions(id) ON DELETE CASCADE,
  author TEXT NOT NULL,
  author_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS vc_comments_submission ON vc_comments(submission_id);

CREATE TABLE IF NOT EXISTS vc_reminders (
  assignment_id TEXT NOT NULL,
  member_id TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  PRIMARY KEY (assignment_id, member_id)
);

-- Labelling Workbench (assignments are drills: mission_id holds the drill id as text)

CREATE TABLE IF NOT EXISTS lw_classes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  instructor_name TEXT NOT NULL,
  instructor_email TEXT,
  instructor_key_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS lw_members (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES lw_classes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT,
  user_id TEXT,
  token_hash TEXT NOT NULL,
  joined_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS lw_members_class ON lw_members(class_id);

CREATE TABLE IF NOT EXISTS lw_assignments (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES lw_classes(id) ON DELETE CASCADE,
  mission_id TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  due_at TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS lw_assignments_class ON lw_assignments(class_id);

CREATE TABLE IF NOT EXISTS lw_submissions (
  id TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL REFERENCES lw_assignments(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES lw_members(id) ON DELETE CASCADE,
  submitted_at TEXT NOT NULL,
  score INTEGER NOT NULL,
  verified_score INTEGER,
  axes TEXT,
  counts TEXT,
  checks TEXT,
  project TEXT NOT NULL,
  size INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS lw_submissions_assignment ON lw_submissions(assignment_id);
CREATE INDEX IF NOT EXISTS lw_submissions_member ON lw_submissions(member_id);

CREATE TABLE IF NOT EXISTS lw_comments (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL REFERENCES lw_submissions(id) ON DELETE CASCADE,
  author TEXT NOT NULL,
  author_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS lw_comments_submission ON lw_comments(submission_id);

CREATE TABLE IF NOT EXISTS lw_reminders (
  assignment_id TEXT NOT NULL,
  member_id TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  PRIMARY KEY (assignment_id, member_id)
);

-- CDM Query & Edit-Check Console (missions M1 to M13; mission_id holds the mission id as text)

CREATE TABLE IF NOT EXISTS cdm_classes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  instructor_name TEXT NOT NULL,
  instructor_email TEXT,
  instructor_key_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cdm_members (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES cdm_classes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT,
  user_id TEXT,
  token_hash TEXT NOT NULL,
  joined_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS cdm_members_class ON cdm_members(class_id);

CREATE TABLE IF NOT EXISTS cdm_assignments (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES cdm_classes(id) ON DELETE CASCADE,
  mission_id TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  due_at TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS cdm_assignments_class ON cdm_assignments(class_id);

CREATE TABLE IF NOT EXISTS cdm_submissions (
  id TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL REFERENCES cdm_assignments(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES cdm_members(id) ON DELETE CASCADE,
  submitted_at TEXT NOT NULL,
  score INTEGER NOT NULL,
  verified_score INTEGER,
  axes TEXT,
  counts TEXT,
  checks TEXT,
  project TEXT NOT NULL,
  size INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS cdm_submissions_assignment ON cdm_submissions(assignment_id);
CREATE INDEX IF NOT EXISTS cdm_submissions_member ON cdm_submissions(member_id);

CREATE TABLE IF NOT EXISTS cdm_comments (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL REFERENCES cdm_submissions(id) ON DELETE CASCADE,
  author TEXT NOT NULL,
  author_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS cdm_comments_submission ON cdm_comments(submission_id);

CREATE TABLE IF NOT EXISTS cdm_reminders (
  assignment_id TEXT NOT NULL,
  member_id TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  PRIMARY KEY (assignment_id, member_id)
);

-- SDTM Mapping Trainer (missions S1 to S26; mission_id holds the mission id as text)

CREATE TABLE IF NOT EXISTS sdtm_classes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  instructor_name TEXT NOT NULL,
  instructor_email TEXT,
  instructor_key_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sdtm_members (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES sdtm_classes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT,
  user_id TEXT,
  token_hash TEXT NOT NULL,
  joined_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sdtm_members_class ON sdtm_members(class_id);

CREATE TABLE IF NOT EXISTS sdtm_assignments (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES sdtm_classes(id) ON DELETE CASCADE,
  mission_id TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  due_at TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sdtm_assignments_class ON sdtm_assignments(class_id);

CREATE TABLE IF NOT EXISTS sdtm_submissions (
  id TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL REFERENCES sdtm_assignments(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES sdtm_members(id) ON DELETE CASCADE,
  submitted_at TEXT NOT NULL,
  score INTEGER NOT NULL,
  verified_score INTEGER,
  axes TEXT,
  counts TEXT,
  checks TEXT,
  project TEXT NOT NULL,
  size INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sdtm_submissions_assignment ON sdtm_submissions(assignment_id);
CREATE INDEX IF NOT EXISTS sdtm_submissions_member ON sdtm_submissions(member_id);

CREATE TABLE IF NOT EXISTS sdtm_comments (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL REFERENCES sdtm_submissions(id) ON DELETE CASCADE,
  author TEXT NOT NULL,
  author_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sdtm_comments_submission ON sdtm_comments(submission_id);

CREATE TABLE IF NOT EXISTS sdtm_reminders (
  assignment_id TEXT NOT NULL,
  member_id TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  PRIMARY KEY (assignment_id, member_id)
);

-- pb_ tables: Protocol Builder (same structure).
CREATE TABLE IF NOT EXISTS pb_classes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  instructor_name TEXT NOT NULL,
  instructor_email TEXT,
  instructor_key_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pb_members (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES pb_classes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT,
  user_id TEXT,
  token_hash TEXT NOT NULL,
  joined_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS pb_members_class ON pb_members(class_id);

CREATE TABLE IF NOT EXISTS pb_assignments (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES pb_classes(id) ON DELETE CASCADE,
  mission_id TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  due_at TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS pb_assignments_class ON pb_assignments(class_id);

CREATE TABLE IF NOT EXISTS pb_submissions (
  id TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL REFERENCES pb_assignments(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES pb_members(id) ON DELETE CASCADE,
  submitted_at TEXT NOT NULL,
  score INTEGER NOT NULL,
  verified_score INTEGER,
  axes TEXT,
  counts TEXT,
  checks TEXT,
  project TEXT NOT NULL,
  size INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS pb_submissions_assignment ON pb_submissions(assignment_id);
CREATE INDEX IF NOT EXISTS pb_submissions_member ON pb_submissions(member_id);

CREATE TABLE IF NOT EXISTS pb_comments (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL REFERENCES pb_submissions(id) ON DELETE CASCADE,
  author TEXT NOT NULL,
  author_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS pb_comments_submission ON pb_comments(submission_id);

CREATE TABLE IF NOT EXISTS pb_reminders (
  assignment_id TEXT NOT NULL,
  member_id TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  PRIMARY KEY (assignment_id, member_id)
);

-- pl_ tables: Plain Language Lab (same structure).
CREATE TABLE IF NOT EXISTS pl_classes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  instructor_name TEXT NOT NULL,
  instructor_email TEXT,
  instructor_key_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pl_members (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES pl_classes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT,
  user_id TEXT,
  token_hash TEXT NOT NULL,
  joined_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS pl_members_class ON pl_members(class_id);

CREATE TABLE IF NOT EXISTS pl_assignments (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES pl_classes(id) ON DELETE CASCADE,
  mission_id TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  due_at TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS pl_assignments_class ON pl_assignments(class_id);

CREATE TABLE IF NOT EXISTS pl_submissions (
  id TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL REFERENCES pl_assignments(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES pl_members(id) ON DELETE CASCADE,
  submitted_at TEXT NOT NULL,
  score INTEGER NOT NULL,
  verified_score INTEGER,
  axes TEXT,
  counts TEXT,
  checks TEXT,
  project TEXT NOT NULL,
  size INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS pl_submissions_assignment ON pl_submissions(assignment_id);
CREATE INDEX IF NOT EXISTS pl_submissions_member ON pl_submissions(member_id);

CREATE TABLE IF NOT EXISTS pl_comments (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL REFERENCES pl_submissions(id) ON DELETE CASCADE,
  author TEXT NOT NULL,
  author_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS pl_comments_submission ON pl_comments(submission_id);

CREATE TABLE IF NOT EXISTS pl_reminders (
  assignment_id TEXT NOT NULL,
  member_id TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  PRIMARY KEY (assignment_id, member_id)
);

-- cs_ tables: CSR & Narrative Studio (same structure).
CREATE TABLE IF NOT EXISTS cs_classes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  instructor_name TEXT NOT NULL,
  instructor_email TEXT,
  instructor_key_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cs_members (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES cs_classes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT,
  user_id TEXT,
  token_hash TEXT NOT NULL,
  joined_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS cs_members_class ON cs_members(class_id);

CREATE TABLE IF NOT EXISTS cs_assignments (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES cs_classes(id) ON DELETE CASCADE,
  mission_id TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  due_at TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS cs_assignments_class ON cs_assignments(class_id);

CREATE TABLE IF NOT EXISTS cs_submissions (
  id TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL REFERENCES cs_assignments(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES cs_members(id) ON DELETE CASCADE,
  submitted_at TEXT NOT NULL,
  score INTEGER NOT NULL,
  verified_score INTEGER,
  axes TEXT,
  counts TEXT,
  checks TEXT,
  project TEXT NOT NULL,
  size INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS cs_submissions_assignment ON cs_submissions(assignment_id);
CREATE INDEX IF NOT EXISTS cs_submissions_member ON cs_submissions(member_id);

CREATE TABLE IF NOT EXISTS cs_comments (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL REFERENCES cs_submissions(id) ON DELETE CASCADE,
  author TEXT NOT NULL,
  author_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS cs_comments_submission ON cs_comments(submission_id);

CREATE TABLE IF NOT EXISTS cs_reminders (
  assignment_id TEXT NOT NULL,
  member_id TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  PRIMARY KEY (assignment_id, member_id)
);

-- rg_ tables: Reporting Guideline Navigator (same structure).
CREATE TABLE IF NOT EXISTS rg_classes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  instructor_name TEXT NOT NULL,
  instructor_email TEXT,
  instructor_key_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rg_members (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES rg_classes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT,
  user_id TEXT,
  token_hash TEXT NOT NULL,
  joined_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS rg_members_class ON rg_members(class_id);

CREATE TABLE IF NOT EXISTS rg_assignments (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES rg_classes(id) ON DELETE CASCADE,
  mission_id TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  due_at TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS rg_assignments_class ON rg_assignments(class_id);

CREATE TABLE IF NOT EXISTS rg_submissions (
  id TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL REFERENCES rg_assignments(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES rg_members(id) ON DELETE CASCADE,
  submitted_at TEXT NOT NULL,
  score INTEGER NOT NULL,
  verified_score INTEGER,
  axes TEXT,
  counts TEXT,
  checks TEXT,
  project TEXT NOT NULL,
  size INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS rg_submissions_assignment ON rg_submissions(assignment_id);
CREATE INDEX IF NOT EXISTS rg_submissions_member ON rg_submissions(member_id);

CREATE TABLE IF NOT EXISTS rg_comments (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL REFERENCES rg_submissions(id) ON DELETE CASCADE,
  author TEXT NOT NULL,
  author_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS rg_comments_submission ON rg_comments(submission_id);

CREATE TABLE IF NOT EXISTS rg_reminders (
  assignment_id TEXT NOT NULL,
  member_id TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  PRIMARY KEY (assignment_id, member_id)
);

-- arp_ tables: Aggregate Report Planner (same structure).
CREATE TABLE IF NOT EXISTS arp_classes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  instructor_name TEXT NOT NULL,
  instructor_email TEXT,
  instructor_key_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS arp_members (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES arp_classes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT,
  user_id TEXT,
  token_hash TEXT NOT NULL,
  joined_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS arp_members_class ON arp_members(class_id);

CREATE TABLE IF NOT EXISTS arp_assignments (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES arp_classes(id) ON DELETE CASCADE,
  mission_id TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  due_at TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS arp_assignments_class ON arp_assignments(class_id);

CREATE TABLE IF NOT EXISTS arp_submissions (
  id TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL REFERENCES arp_assignments(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES arp_members(id) ON DELETE CASCADE,
  submitted_at TEXT NOT NULL,
  score INTEGER NOT NULL,
  verified_score INTEGER,
  axes TEXT,
  counts TEXT,
  checks TEXT,
  project TEXT NOT NULL,
  size INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS arp_submissions_assignment ON arp_submissions(assignment_id);
CREATE INDEX IF NOT EXISTS arp_submissions_member ON arp_submissions(member_id);

CREATE TABLE IF NOT EXISTS arp_comments (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL REFERENCES arp_submissions(id) ON DELETE CASCADE,
  author TEXT NOT NULL,
  author_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS arp_comments_submission ON arp_comments(submission_id);

CREATE TABLE IF NOT EXISTS arp_reminders (
  assignment_id TEXT NOT NULL,
  member_id TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  PRIMARY KEY (assignment_id, member_id)
);
