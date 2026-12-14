-- =====================================================================
-- FCC134 Introduction to Web Programming - Part B
-- Project A: Foundation Final Semester Project Repository
-- Database name: fcc134_aiu25101154_projecta
--
-- HOW TO RUN IN pgAdmin:
--   1. Right-click "Databases" -> Create -> Database...
--      Name: fcc134_aiu25101154_projecta -> Save
--   2. Click the new database -> Tools -> Query Tool
--   3. Open this file (folder icon) or paste it, then press F5 (Execute)
-- The script can be run again safely: it drops and recreates the tables.
-- =====================================================================

DROP TABLE IF EXISTS evaluation, submission, project_member, project,
                     lecturer, student, programme CASCADE;

-- ---------------------------------------------------------------------
-- 1. PROGRAMME - foundation programmes offered by the Foundation Centre
-- ---------------------------------------------------------------------
CREATE TABLE programme (
    programme_id    SERIAL       PRIMARY KEY,
    programme_code  VARCHAR(10)  NOT NULL UNIQUE,
    programme_name  VARCHAR(100) NOT NULL,
    duration_months INTEGER      NOT NULL CHECK (duration_months > 0)
);

-- ---------------------------------------------------------------------
-- 2. STUDENT - foundation students (PK = matric number)
-- ---------------------------------------------------------------------
CREATE TABLE student (
    student_id    VARCHAR(12)  PRIMARY KEY,
    programme_id  INTEGER      NOT NULL REFERENCES programme (programme_id),
    full_name     VARCHAR(100) NOT NULL,
    email         VARCHAR(100) NOT NULL UNIQUE,
    phone         VARCHAR(20),
    intake        VARCHAR(20)  NOT NULL
);

-- ---------------------------------------------------------------------
-- 3. LECTURER - academic staff who supervise and evaluate projects
-- ---------------------------------------------------------------------
CREATE TABLE lecturer (
    lecturer_id  SERIAL       PRIMARY KEY,
    staff_no     VARCHAR(10)  NOT NULL UNIQUE,
    full_name    VARCHAR(100) NOT NULL,
    email        VARCHAR(100) NOT NULL UNIQUE,
    department   VARCHAR(100) NOT NULL,
    phone        VARCHAR(20)
);

-- ---------------------------------------------------------------------
-- 4. PROJECT - final semester projects (each has ONE supervisor)
-- ---------------------------------------------------------------------
CREATE TABLE project (
    project_id    SERIAL       PRIMARY KEY,
    supervisor_id INTEGER      NOT NULL REFERENCES lecturer (lecturer_id),
    title         VARCHAR(150) NOT NULL,
    description   TEXT,
    category      VARCHAR(50)  NOT NULL,
    semester      VARCHAR(20)  NOT NULL,
    start_date    DATE         NOT NULL,
    status        VARCHAR(20)  NOT NULL DEFAULT 'In Progress'
                  CHECK (status IN ('In Progress', 'Submitted', 'Under Evaluation', 'Completed'))
);

-- ---------------------------------------------------------------------
-- 5. PROJECT_MEMBER - junction table resolving STUDENT M:N PROJECT
-- ---------------------------------------------------------------------
CREATE TABLE project_member (
    member_id    SERIAL      PRIMARY KEY,
    project_id   INTEGER     NOT NULL REFERENCES project (project_id),
    student_id   VARCHAR(12) NOT NULL REFERENCES student (student_id),
    member_role  VARCHAR(30) NOT NULL,
    joined_date  DATE        NOT NULL,
    UNIQUE (project_id, student_id)          -- a student joins a project only once
);

-- ---------------------------------------------------------------------
-- 6. SUBMISSION - files (proposal, reports, slides) uploaded per project
-- ---------------------------------------------------------------------
CREATE TABLE submission (
    submission_id   SERIAL       PRIMARY KEY,
    project_id      INTEGER      NOT NULL REFERENCES project (project_id),
    submitted_by    VARCHAR(12)  NOT NULL REFERENCES student (student_id),
    submission_type VARCHAR(30)  NOT NULL
                    CHECK (submission_type IN ('Proposal', 'Progress Report', 'Final Report', 'Presentation Slides')),
    file_name       VARCHAR(150) NOT NULL,
    submitted_at    TIMESTAMP    NOT NULL,
    version_no      INTEGER      NOT NULL DEFAULT 1 CHECK (version_no >= 1),
    UNIQUE (project_id, submission_type, version_no)
);

-- ---------------------------------------------------------------------
-- 7. EVALUATION - grading records (report /60 + presentation /40)
-- ---------------------------------------------------------------------
CREATE TABLE evaluation (
    evaluation_id      SERIAL       PRIMARY KEY,
    project_id         INTEGER      NOT NULL REFERENCES project (project_id),
    evaluator_id       INTEGER      NOT NULL REFERENCES lecturer (lecturer_id),
    evaluation_date    DATE         NOT NULL,
    report_score       NUMERIC(5,2) NOT NULL CHECK (report_score BETWEEN 0 AND 60),
    presentation_score NUMERIC(5,2) NOT NULL CHECK (presentation_score BETWEEN 0 AND 40),
    total_score        NUMERIC(5,2) NOT NULL,
    grade              VARCHAR(2)   NOT NULL
                       CHECK (grade IN ('A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'D', 'F')),
    comments           TEXT,
    CHECK (total_score = report_score + presentation_score),
    UNIQUE (project_id, evaluator_id)        -- one evaluation per lecturer per project
);

-- =====================================================================
-- SAMPLE DATA (5+ records per table)
-- =====================================================================

INSERT INTO programme (programme_code, programme_name, duration_months) VALUES
('FIC',  'Foundation in Computing',        12),
('FIB',  'Foundation in Business',         12),
('FISS', 'Foundation in Social Sciences',  12),
('FIS',  'Foundation in Science',          12),
('FIE',  'Foundation in Education',        12);

INSERT INTO student (student_id, programme_id, full_name, email, phone, intake) VALUES
('AIU25102001', 1, 'Akmal Tursunov',               'akmal.tursunov@student.aiu.edu.my',  '+60 11-2345 6701', 'March 2026'),
('AIU25102002', 1, 'Dilnoza Karimova',             'dilnoza.karimova@student.aiu.edu.my','+60 11-2345 6702', 'March 2026'),
('AIU25102003', 1, 'Aisha Bello',                  'aisha.bello@student.aiu.edu.my',     '+60 11-2345 6703', 'March 2026'),
('AIU25102004', 2, 'Mohammed Rafiq Hossain',       'rafiq.hossain@student.aiu.edu.my',   '+60 11-2345 6704', 'March 2026'),
('AIU25102005', 1, 'Siti Nur Aqilah binti Azmi',   'aqilah.azmi@student.aiu.edu.my',     '+60 11-2345 6705', 'March 2026'),
('AIU25102006', 3, 'Ahmed Abdullahi',              'ahmed.abdullahi@student.aiu.edu.my', '+60 11-2345 6706', 'March 2026'),
('AIU25102007', 1, 'Bekzod Rahimov',               'bekzod.rahimov@student.aiu.edu.my',  '+60 11-2345 6707', 'March 2026'),
('AIU25102008', 4, 'Fatima Zahra Ndiaye',          'fatima.ndiaye@student.aiu.edu.my',   '+60 11-2345 6708', 'March 2026'),
('AIU25102009', 2, 'Rizwan Ahmed Khan',            'rizwan.khan@student.aiu.edu.my',     '+60 11-2345 6709', 'March 2026'),
('AIU25102010', 1, 'Nilufar Saidova',              'nilufar.saidova@student.aiu.edu.my', '+60 11-2345 6710', 'March 2026');

INSERT INTO lecturer (staff_no, full_name, email, department, phone) VALUES
('STF1021', 'Dr. Nurul Huda binti Ismail',    'nurulhuda@aiu.edu.my', 'Computing',              '+60 4-728 1021'),
('STF1034', 'Mr. Hafiz bin Rahman',           'hafiz.r@aiu.edu.my',   'Computing',              '+60 4-728 1034'),
('STF1047', 'Dr. Siti Aminah binti Yusof',    'sitiaminah@aiu.edu.my','Business and Management','+60 4-728 1047'),
('STF1052', 'Ms. Priya Devi a/p Raman',       'priya.devi@aiu.edu.my','General Studies',        '+60 4-728 1052'),
('STF1068', 'Dr. Ahmad Faiz bin Zulkifli',    'ahmadfaiz@aiu.edu.my', 'Computing',              '+60 4-728 1068'),
('STF1073', 'Mr. Daniel Lim Wei Jie',         'daniel.lim@aiu.edu.my','Science and Mathematics','+60 4-728 1073');

INSERT INTO project (supervisor_id, title, description, category, semester, start_date, status) VALUES
(1, 'Smart Attendance System Using QR Codes',
    'Web system where students scan a QR code to record class attendance.', 'Web Application', '2026/2027 S3', '2026-09-07', 'Completed'),
(2, 'Campus Food Delivery Mobile App',
    'Mobile app for ordering food from campus cafeterias to the hostels.',   'Mobile Application', '2026/2027 S3', '2026-09-07', 'Completed'),
(5, 'Hostel Maintenance Request Portal',
    'Portal for residents to report and track hostel repair requests.',     'Web Application', '2026/2027 S3', '2026-09-07', 'Completed'),
(3, 'Student Budget Tracker',
    'Tool that helps students record spending and plan monthly budgets.',   'Web Application', '2026/2027 S3', '2026-09-14', 'Under Evaluation'),
(1, 'Library Seat Finder Dashboard',
    'Dashboard showing which library seats and rooms are free in real time.','Data Dashboard', '2026/2027 S3', '2026-09-14', 'In Progress');

INSERT INTO project_member (project_id, student_id, member_role, joined_date) VALUES
(1, 'AIU25102001', 'Team Leader',         '2026-09-07'),
(1, 'AIU25102002', 'Developer',           '2026-09-07'),
(2, 'AIU25102003', 'Team Leader',         '2026-09-07'),
(2, 'AIU25102007', 'Developer',           '2026-09-07'),
(3, 'AIU25102005', 'Team Leader',         '2026-09-07'),
(3, 'AIU25102010', 'Designer',            '2026-09-07'),
(4, 'AIU25102004', 'Team Leader',         '2026-09-14'),
(4, 'AIU25102009', 'Researcher',          '2026-09-14'),
(5, 'AIU25102006', 'Team Leader',         '2026-09-14'),
(5, 'AIU25102008', 'Data Analyst',        '2026-09-14');

INSERT INTO submission (project_id, submitted_by, submission_type, file_name, submitted_at, version_no) VALUES
(1, 'AIU25102001', 'Proposal',            'P01_Proposal_v1.pdf',           '2026-09-21 10:15', 1),
(1, 'AIU25102002', 'Final Report',        'P01_FinalReport_v1.pdf',        '2026-11-02 21:40', 1),
(2, 'AIU25102003', 'Proposal',            'P02_Proposal_v1.pdf',           '2026-09-22 09:05', 1),
(2, 'AIU25102007', 'Final Report',        'P02_FinalReport_v1.pdf',        '2026-11-03 18:20', 1),
(3, 'AIU25102005', 'Final Report',        'P03_FinalReport_v1.pdf',        '2026-11-01 16:45', 1),
(3, 'AIU25102010', 'Presentation Slides', 'P03_Slides_v1.pptx',            '2026-11-04 08:30', 1),
(4, 'AIU25102004', 'Progress Report',     'P04_ProgressReport_v1.pdf',     '2026-10-12 14:00', 1),
(4, 'AIU25102009', 'Final Report',        'P04_FinalReport_v1.pdf',        '2026-11-10 23:10', 1),
(5, 'AIU25102006', 'Proposal',            'P05_Proposal_v1.pdf',           '2026-09-28 11:25', 1),
(5, 'AIU25102008', 'Proposal',            'P05_Proposal_v2.pdf',           '2026-10-05 15:50', 2);

INSERT INTO evaluation (project_id, evaluator_id, evaluation_date, report_score, presentation_score, total_score, grade, comments) VALUES
(1, 1, '2026-11-09', 52.00, 34.00, 86.00, 'A',  'Working system, clear report and confident demo.'),
(1, 4, '2026-11-09', 50.00, 33.00, 83.00, 'A',  'Good testing section; add more user feedback.'),
(2, 2, '2026-11-10', 45.00, 30.00, 75.00, 'A-', 'Solid app; payment flow needs more validation.'),
(2, 6, '2026-11-10', 43.00, 29.00, 72.00, 'B+', 'Good idea; report structure could be clearer.'),
(3, 5, '2026-11-11', 40.00, 27.50, 67.50, 'B',  'Useful portal; literature review is too short.'),
(4, 3, '2026-11-17', 47.00, 31.00, 78.00, 'A-', 'Well-researched; final grade after second marker.');

-- =====================================================================
-- CHECK QUERIES (optional - run to confirm everything works)
-- =====================================================================
-- Row count of every table
SELECT 'programme' AS table_name, COUNT(*) FROM programme
UNION ALL SELECT 'student',        COUNT(*) FROM student
UNION ALL SELECT 'lecturer',       COUNT(*) FROM lecturer
UNION ALL SELECT 'project',        COUNT(*) FROM project
UNION ALL SELECT 'project_member', COUNT(*) FROM project_member
UNION ALL SELECT 'submission',     COUNT(*) FROM submission
UNION ALL SELECT 'evaluation',     COUNT(*) FROM evaluation;

-- Projects with their supervisor, members and average score
SELECT p.title,
       l.full_name                          AS supervisor,
       STRING_AGG(DISTINCT s.full_name, ', ') AS members,
       ROUND(AVG(e.total_score), 2)         AS avg_score
FROM project p
JOIN lecturer l             ON l.lecturer_id = p.supervisor_id
JOIN project_member pm      ON pm.project_id = p.project_id
JOIN student s              ON s.student_id  = pm.student_id
LEFT JOIN evaluation e      ON e.project_id  = p.project_id
GROUP BY p.project_id, p.title, l.full_name
ORDER BY p.project_id;
