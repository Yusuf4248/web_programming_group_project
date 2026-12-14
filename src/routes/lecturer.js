// lecturer.js - the pages of a logged-in lecturer: dashboard, inbox and evaluation.

const express = require('express');
const db = require('../db');
const { requireLogin, requireRole } = require('../middleware/auth');
const { friendlyDbError } = require('../middleware/errors');
const { redirectWithMessage } = require('../utils/flash');
const { formatDate, formatScore, today } = require('../utils/format');
const { GRADE_SCALE, MAX_REPORT_SCORE, MAX_PRESENTATION_SCORE, gradeFor, totalScore } = require('../utils/grade');
const { text, parseId, parseScore, isValidDate, hasErrors } = require('../utils/validation');
const {
  getProject, getMembers, getSubmissions, getSupervisedSubmissions, getProjectsWaitingFor,
} = require('../utils/queries');

const router = express.Router();

// Everything in this file is for lecturers only.
router.use(['/lecturer', '/evaluate'], requireLogin, requireRole('lecturer'));

const MAX_COMMENT_LENGTH = 2000;

// Lecturer Dashboard
router.get('/lecturer/dashboard', async (req, res) => {
  res.render('lecturer/dashboard', {
    supervised: await db.many(
      `SELECT p.project_id, p.title, p.category, p.status,
              (SELECT COUNT(*) FROM submission sb WHERE sb.project_id = p.project_id) AS file_count,
              (SELECT ROUND(AVG(e.total_score), 2) FROM evaluation e WHERE e.project_id = p.project_id) AS avg_score
       FROM project p
       WHERE p.supervisor_id = $1
       ORDER BY p.project_id`, [req.user.id]),
    waiting: await getProjectsWaitingFor(req.user.id),
    latest: await getSupervisedSubmissions(req.user.id, 4),
    evaluationCount: (await db.one('SELECT COUNT(*) FROM evaluation WHERE evaluator_id = $1', [req.user.id])).count,
  });
});

// Submissions Inbox: files and notes from the projects this lecturer supervises
router.get('/lecturer/submissions', async (req, res) => {
  res.render('lecturer/inbox', { submissions: await getSupervisedSubmissions(req.user.id, 100) });
});

// Evaluate Projects: choose a project
router.get('/evaluate', async (req, res) => {
  res.render('lecturer/evaluate-list', {
    waiting: await getProjectsWaitingFor(req.user.id),
    done: await db.many(
      `SELECT p.project_id, p.title, ev.total_score, ev.grade, ev.evaluation_date
       FROM evaluation ev JOIN project p ON p.project_id = ev.project_id
       WHERE ev.evaluator_id = $1
       ORDER BY ev.evaluation_date DESC, p.project_id`, [req.user.id]),
  });
});

/** The evaluation this lecturer already gave for a project, or null. */
function getMyEvaluation(projectId, lecturerId) {
  return db.one('SELECT * FROM evaluation WHERE project_id = $1 AND evaluator_id = $2', [projectId, lecturerId]);
}

/** Show the evaluation form (Interface 6), also again after an error. */
async function showForm(res, project, existing, values, errors = {}, justSaved = false) {
  const report = parseScore(values.report_score, MAX_REPORT_SCORE);
  const presentation = parseScore(values.presentation_score, MAX_PRESENTATION_SCORE);

  res.status(hasErrors(errors) ? 422 : 200).render('lecturer/evaluate', {
    project,
    values,
    errors,
    justSaved,
    isUpdate: existing !== null,
    members: await getMembers(project.project_id),
    submissions: await getSubmissions(project.project_id),
    // Total for the first view. After that evaluate.js keeps it up to date.
    total: report !== null && presentation !== null ? totalScore(report, presentation) : null,
    scoreFields: [
      { name: 'report_score', label: 'Report score', maximum: MAX_REPORT_SCORE, score: report },
      { name: 'presentation_score', label: 'Presentation score', maximum: MAX_PRESENTATION_SCORE, score: presentation },
    ],
    gradeScale: GRADE_SCALE,
    maxCommentLength: MAX_COMMENT_LENGTH,
  });
}

// Interface 6: Lecturer Evaluation
router.get('/evaluate/:projectId', async (req, res, next) => {
  const projectId = parseId(req.params.projectId);
  const project = projectId && await getProject(projectId);
  if (!project) {
    return next(); // 404 page
  }

  // UNIQUE (project_id, evaluator_id): if there is an evaluation, load it for editing.
  const existing = await getMyEvaluation(projectId, req.user.id);
  const values = existing
    ? {
      evaluation_date: existing.evaluation_date,
      report_score: formatScore(existing.report_score),
      presentation_score: formatScore(existing.presentation_score),
      comments: existing.comments || '',
    }
    : { evaluation_date: today(), report_score: '', presentation_score: '', comments: '' };

  await showForm(res, project, existing, values, {}, 'saved' in req.query);
});

router.post('/evaluate/:projectId', async (req, res, next) => {
  const projectId = parseId(req.params.projectId);
  const project = projectId && await getProject(projectId);
  if (!project) {
    return next();
  }

  const values = {
    evaluation_date: text(req.body, 'evaluation_date'),
    report_score: text(req.body, 'report_score'),
    presentation_score: text(req.body, 'presentation_score'),
    comments: text(req.body, 'comments'),
  };
  const report = parseScore(values.report_score, MAX_REPORT_SCORE);
  const presentation = parseScore(values.presentation_score, MAX_PRESENTATION_SCORE);

  const errors = {};
  if (report === null) {
    errors.report_score = `Enter a number from 0 to ${MAX_REPORT_SCORE} (up to 2 decimals).`;
  }
  if (presentation === null) {
    errors.presentation_score = `Enter a number from 0 to ${MAX_PRESENTATION_SCORE} (up to 2 decimals).`;
  }
  // Dates like "2026-11-17" can be compared as text.
  if (!isValidDate(values.evaluation_date) || values.evaluation_date > today() || values.evaluation_date < project.start_date) {
    errors.evaluation_date = `Choose a date between the project start (${formatDate(project.start_date)}) and today.`;
  }
  if (values.comments.length > MAX_COMMENT_LENGTH) {
    errors.comments = `The comment is too long (maximum ${MAX_COMMENT_LENGTH} characters).`;
  }

  if (!hasErrors(errors)) {
    // The total and grade on the screen are never used. The server calculates them again.
    const total = totalScore(report, presentation);
    const grade = gradeFor(total);
    try {
      await db.transaction(async (client) => {
        // The first time this adds a row. After that it updates the same row.
        await client.query(
          `INSERT INTO evaluation (project_id, evaluator_id, evaluation_date, report_score,
                                   presentation_score, total_score, grade, comments)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (project_id, evaluator_id) DO UPDATE SET
               evaluation_date    = EXCLUDED.evaluation_date,
               report_score       = EXCLUDED.report_score,
               presentation_score = EXCLUDED.presentation_score,
               total_score        = EXCLUDED.total_score,
               grade              = EXCLUDED.grade,
               comments           = EXCLUDED.comments`,
          [projectId, req.user.id, values.evaluation_date, report, presentation, total, grade, values.comments || null]);

        // The first evaluation moves the project to the next status.
        await client.query(
          "UPDATE project SET status = 'Under Evaluation' WHERE project_id = $1 AND status = 'Submitted'", [projectId]);
      });
      return redirectWithMessage(req, res, next, `/evaluate/${projectId}?saved`,
        'success', `Evaluation saved: ${total}/100, grade ${grade}.`);
    } catch (dbError) {
      errors.form = friendlyDbError(dbError);
    }
  }

  await showForm(res, project, await getMyEvaluation(projectId, req.user.id), values, errors);
});

module.exports = router;
