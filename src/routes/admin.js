// admin.js - admin dashboard. The management pages are in the folder routes/admin/.

const express = require('express');
const db = require('../db');
const { requireLogin, requireRole } = require('../middleware/auth');
const { PROJECT_STATUSES } = require('../utils/validation');

const router = express.Router();

// This line protects every address that starts with /admin.
router.use(requireLogin, requireRole('admin'));

router.get('/', async (req, res) => {
  const statusRows = await db.many('SELECT status, COUNT(*) FROM project GROUP BY status');
  res.render('admin/dashboard', {
    counts: await db.one(`SELECT (SELECT COUNT(*) FROM programme) AS programmes,
                                 (SELECT COUNT(*) FROM student)   AS students,
                                 (SELECT COUNT(*) FROM lecturer)  AS lecturers,
                                 (SELECT COUNT(*) FROM project)   AS projects`),
    perStatus: PROJECT_STATUSES.map((status) => {
      const row = statusRows.find((item) => item.status === status);
      return { status, count: row ? row.count : 0 };
    }),
    withoutProject: await db.many(
      `SELECT s.student_id, s.full_name, p.programme_code
       FROM student s JOIN programme p ON p.programme_id = s.programme_id
       WHERE NOT EXISTS (SELECT 1 FROM project_member pm WHERE pm.student_id = s.student_id)
       ORDER BY s.student_id`),
  });
});

router.use('/programmes', require('./admin/programmes'));
router.use('/students', require('./admin/students'));
router.use('/lecturers', require('./admin/lecturers'));
router.use('/projects', require('./admin/projects'));

module.exports = router;
