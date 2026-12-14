// student.js - the pages of a logged-in student: dashboard, own project, results.

const express = require('express');
const db = require('../db');
const { requireLogin, requireRole } = require('../middleware/auth');
const { progressStages } = require('../utils/progress');
const { getProject, getStudentProjects, getMembers, getSubmissions, getEvaluations } = require('../utils/queries');

const router = express.Router();

// Everything in this file that starts with /student is for students only.
router.use('/student', requireLogin, requireRole('student'));

// Static list: the database has no table for deadlines.
const DEADLINES = [
  { text: 'Reflection form', date: '28 Nov', colour: 'amber' },
  { text: 'Project poster upload', date: '5 Dec', colour: 'blue' },
];

/** Latest submissions and evaluations of a project together, newest first. */
function getRecentActivity(projectId) {
  return db.many(
    `SELECT 'submission' AS kind, sb.submission_type, s.full_name, NULL AS total_score,
            sb.submitted_at AS happened_at, sb.submission_id AS record_id
     FROM submission sb JOIN student s ON s.student_id = sb.submitted_by
     WHERE sb.project_id = $1
     UNION ALL
     SELECT 'evaluation', NULL, l.full_name, ev.total_score, ev.evaluation_date, ev.evaluation_id
     FROM evaluation ev JOIN lecturer l ON l.lecturer_id = ev.evaluator_id
     WHERE ev.project_id = $1
     ORDER BY happened_at DESC, record_id DESC
     LIMIT 5`, [projectId]);
}

// Interface 2: Student Dashboard
router.get('/student/dashboard', async (req, res) => {
  const myProjects = await getStudentProjects(req.user.id);
  if (myProjects.length === 0) {
    return res.render('student/no-project');
  }

  const projectId = myProjects[0].project_id; // the newest one
  const project = await getProject(projectId);
  const submissions = await getSubmissions(projectId);
  const evaluations = await getEvaluations(projectId);

  res.render('student/dashboard', {
    project,
    submissions,
    stages: progressStages(project, submissions, evaluations),
    members: await getMembers(projectId),
    activity: await getRecentActivity(projectId),
    deadlines: DEADLINES,
  });
});

// "My Project" in the sidebar: open the details page of the student's project.
router.get('/student/project', async (req, res) => {
  const myProjects = await getStudentProjects(req.user.id);
  res.redirect(myProjects.length > 0 ? `/projects/${myProjects[0].project_id}` : '/student/dashboard');
});

// Evaluation Results: scores and comments of the lecturers
router.get('/student/results', async (req, res) => {
  const results = [];
  for (const { project_id: projectId } of await getStudentProjects(req.user.id)) {
    results.push({ project: await getProject(projectId), evaluations: await getEvaluations(projectId) });
  }
  res.render('student/results', { results });
});

module.exports = router;
