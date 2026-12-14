-- =====================================================================
-- 02_auth.sql - what the website needs besides the 7 tables
-- Run it AFTER 01_schema_and_data.sql. Then run: npm run seed
-- It is safe to run this file again. The existing data is kept.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Passwords for students and lecturers
--    "npm run seed" fills this column with bcrypt hashes.
-- ---------------------------------------------------------------------
ALTER TABLE student  ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);
ALTER TABLE lecturer ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);

-- ---------------------------------------------------------------------
-- 2. Administrator accounts ("npm run seed" adds the user "admin")
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS admin_user (
    admin_id      SERIAL       PRIMARY KEY,
    username      VARCHAR(50)  NOT NULL UNIQUE,
    full_name     VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL
);

-- ---------------------------------------------------------------------
-- 3. Login sessions (the columns are fixed by the connect-pg-simple package)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS session (
    sid    VARCHAR      PRIMARY KEY,
    sess   JSON         NOT NULL,
    expire TIMESTAMP(6) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_session_expire ON session (expire);

-- ---------------------------------------------------------------------
-- 4. Uploaded files (1:1 with submission)
--    submission.file_name is the ORIGINAL name. On disk each file has a
--    random safe name. That name and the student's optional note are kept
--    here, so the original submission table does not change.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS submission_file (
    submission_id INTEGER     PRIMARY KEY,
    stored_name   VARCHAR(60) NOT NULL UNIQUE,   -- name inside storage/uploads/
    note          TEXT                           -- optional note to the supervisor
);

-- Script 01 drops and recreates the submission table, which also removes this
-- foreign key. So it is added again here, after removing rows without a submission.
DELETE FROM submission_file f
WHERE NOT EXISTS (SELECT 1 FROM submission s WHERE s.submission_id = f.submission_id);

ALTER TABLE submission_file DROP CONSTRAINT IF EXISTS submission_file_submission_id_fkey;
ALTER TABLE submission_file ADD CONSTRAINT submission_file_submission_id_fkey
    FOREIGN KEY (submission_id) REFERENCES submission (submission_id) ON DELETE CASCADE;
