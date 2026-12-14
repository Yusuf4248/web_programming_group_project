// projects.js - manage projects: details, supervisor and team members.

const express = require('express');
const db = require('../../db');
const { friendlyDbError, FOREIGN_KEY_ERROR, UNIQUE_ERROR } = require('../../middleware/errors');
const { redirectWithMessage } = require('../../utils/flash');
const { today } = require('../../utils/format');
const { getProject, getMembers } = require('../../utils/queries');
const { PROJECT_STATUSES, parseId, readForm, isValidDate, hasErrors } = require('../../utils/validation');
const { deleteRecord } = require('./helpers');

const router = express.Router();
const LIST = '/admin/projects';

router.get('/', async (req, res) => {
  res.render('admin/projects', {
    projects: await db.many(
      `SELECT p.project_id, p.title, p.category, p.status, l.full_name AS supervisor_name,
              (SELECT COUNT(*) FROM project_member pm WHERE pm.project_id = p.project_id) AS member_count
       FROM project p JOIN lecturer l ON l.lecturer_id = p.supervisor_id
       ORDER BY p.project_id`),
  });
});

/** Choices for the supervisor list in the form. */
function getLecturerOptions() {
  return db.many(
    `SELECT lecturer_id AS value, full_name || ' (' || department || ')' AS text
     FROM lecturer ORDER BY full_name`);
}

async function showForm(res, id, values, errors = {}) {
  res.status(hasErrors(errors) ? 422 : 200).render('admin/project-form', {
    id, values, errors,
    lecturers: await getLecturerOptions(),
    statuses: PROJECT_STATUSES.map((status) => ({ value: status, text: status })),
    categories: await db.many('SELECT DISTINCT category FROM project ORDER BY category'),
  });
}

router.get('/new', (req, res) => showForm(res, null, { status: 'In Progress', start_date: today() }));

router.get('/:id/edit', async (req, res, next) => {
  const id = parseId(req.params.id);
  const project = id && await getProject(id);
  return project ? showForm(res, id, project) : next();
});

/** Save a new project (id is null) or the changes of an existing one. */
async function save(req, res, next, id) {
  const { values, errors } = readForm(req.body, {
    title: ['Title', 150, true],
    description: ['Description', 5000, false],
    category: ['Category', 50, true],
    semester: ['Semester', 20, true],
    start_date: ['Start date', 10, true],
    status: ['Status', 20, true],
    supervisor_id: ['Supervisor', 10, true],
  });
  if (!errors.semester && !/^\d{4}\/\d{4} S[1-3]$/.test(values.semester)) {
    errors.semester = 'Write the semester like this: 2026/2027 S3';
  }
  if (!errors.start_date && !isValidDate(values.start_date)) {
    errors.start_date = 'This is not a valid date.';
  }
  if (!errors.status && !PROJECT_STATUSES.includes(values.status)) {
    errors.status = 'Choose a status from the list.';
  }
  const lecturers = await getLecturerOptions();
  if (!errors.supervisor_id && !lecturers.some((row) => String(row.value) === values.supervisor_id)) {
    errors.supervisor_id = 'Choose a lecturer from the list.';
  }

  if (!hasErrors(errors)) {
    const params = [values.supervisor_id, values.title, values.description || null, values.category,
      values.semester, values.start_date, values.status];
    try {
      if (id === null) {
        const project = await db.one(
          `INSERT INTO project (supervisor_id, title, description, category, semester, start_date, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING project_id`, params);
        return redirectWithMessage(req, res, next, `${LIST}/${project.project_id}/members`,
          'success', 'The project was created. Now add the team members.');
      }
      await db.run(
        `UPDATE project SET supervisor_id = $1, title = $2, description = $3, category = $4,
                semester = $5, start_date = $6, status = $7
         WHERE project_id = $8`, [...params, id]);
      return redirectWithMessage(req, res, next, LIST, 'success', 'The project was saved.');
    } catch (error) {
      errors.form = friendlyDbError(error);
    }
  }
  await showForm(res, id, values, errors);
}

router.post('/', (req, res, next) => save(req, res, next, null));

router.post('/:id', (req, res, next) => {
  const id = parseId(req.params.id);
  return id ? save(req, res, next, id) : next();
});

router.post('/:id/delete', (req, res, next) => deleteRecord(req, res, next, {
  sql: 'DELETE FROM project WHERE project_id = $1',
  params: [parseId(req.params.id)],
  name: 'The project',
  inUseMessage: 'This project still has team members, submissions or evaluations, so it cannot be deleted.',
  backTo: LIST,
}));

// ---------- Team members of one project ----------

async function showMembers(res, project, values, errors = {}) {
  res.status(hasErrors(errors) ? 422 : 200).render('admin/project-members', {
    project, values, errors,
    members: await getMembers(project.project_id),
    // Only students who are not in this project yet.
    students: await db.many(
      `SELECT s.student_id AS value, s.full_name || ' (' || s.student_id || ')' AS text
       FROM student s
       WHERE NOT EXISTS (SELECT 1 FROM project_member pm
                         WHERE pm.student_id = s.student_id AND pm.project_id = $1)
       ORDER BY s.full_name`, [project.project_id]),
  });
}

router.get('/:id/members', async (req, res, next) => {
  const id = parseId(req.params.id);
  const project = id && await getProject(id);
  return project ? showMembers(res, project, { joined_date: today() }) : next();
});

router.post('/:id/members', async (req, res, next) => {
  const id = parseId(req.params.id);
  const project = id && await getProject(id);
  if (!project) {
    return next();
  }

  const { values, errors } = readForm(req.body, {
    student_id: ['Student', 12, true],
    member_role: ['Role', 30, true],
    joined_date: ['Joined date', 10, true],
  });
  if (!errors.joined_date && !isValidDate(values.joined_date)) {
    errors.joined_date = 'This is not a valid date.';
  }

  if (!hasErrors(errors)) {
    try {
      await db.run(
        'INSERT INTO project_member (project_id, student_id, member_role, joined_date) VALUES ($1, $2, $3, $4)',
        [id, values.student_id, values.member_role, values.joined_date]);
      return redirectWithMessage(req, res, next, `${LIST}/${id}/members`, 'success', 'The team member was added.');
    } catch (error) {
      if (error.code === UNIQUE_ERROR) {
        errors.form = 'This student is already in the project.';
      } else if (error.code === FOREIGN_KEY_ERROR) {
        errors.form = 'This student does not exist.';
      } else {
        errors.form = friendlyDbError(error);
      }
    }
  }
  await showMembers(res, project, values, errors);
});

// The project id is part of the condition, so only members of THIS project can be removed.
router.post('/:id/members/:memberId/delete', (req, res, next) => deleteRecord(req, res, next, {
  sql: 'DELETE FROM project_member WHERE member_id = $1 AND project_id = $2',
  params: [parseId(req.params.memberId), parseId(req.params.id)],
  name: 'The team member',
  inUseMessage: 'This member is still used by other records.',
  backTo: parseId(req.params.id) ? `${LIST}/${parseId(req.params.id)}/members` : LIST,
}));

module.exports = router;
