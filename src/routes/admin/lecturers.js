// lecturers.js - list, add, edit and delete lecturers.

const express = require('express');
const db = require('../../db');
const { friendlyDbError } = require('../../middleware/errors');
const { redirectWithMessage } = require('../../utils/flash');
const { parseId, readForm, isEmail, hasErrors } = require('../../utils/validation');
const { deleteRecord, readPassword } = require('./helpers');

const router = express.Router();
const LIST = '/admin/lecturers';

router.get('/', async (req, res) => {
  res.render('admin/lecturers', {
    lecturers: await db.many(
      `SELECT l.lecturer_id, l.staff_no, l.full_name, l.email, l.department,
              (SELECT COUNT(*) FROM project p WHERE p.supervisor_id = l.lecturer_id) AS project_count
       FROM lecturer l ORDER BY l.staff_no`),
  });
});

function showForm(res, id, values, errors = {}) {
  res.status(hasErrors(errors) ? 422 : 200).render('admin/lecturer-form', { id, values, errors });
}

router.get('/new', (req, res) => showForm(res, null, {}));

router.get('/:id/edit', async (req, res, next) => {
  const id = parseId(req.params.id);
  const lecturer = id && await db.one(
    'SELECT staff_no, full_name, email, department, phone FROM lecturer WHERE lecturer_id = $1', [id]);
  return lecturer ? showForm(res, id, lecturer) : next();
});

/** Save a new lecturer (id is null) or the changes of an existing one. */
async function save(req, res, next, id) {
  const { values, errors } = readForm(req.body, {
    staff_no: ['Staff number', 10, true],
    full_name: ['Full name', 100, true],
    email: ['Email', 100, true],
    department: ['Department', 100, true],
    phone: ['Phone', 20, false],
  });
  values.staff_no = values.staff_no.toUpperCase();

  if (!errors.staff_no && !/^[A-Z0-9]+$/.test(values.staff_no)) {
    errors.staff_no = 'Use letters and numbers only, for example STF1021.';
  }
  if (!errors.email && !isEmail(values.email)) {
    errors.email = 'This is not a valid email address.';
  }
  const password = await readPassword(req.body, id === null);
  if (password.error) {
    errors.password = password.error;
  }

  if (!hasErrors(errors)) {
    const params = [values.staff_no, values.full_name, values.email, values.department, values.phone || null, password.hash];
    try {
      if (id === null) {
        await db.run(
          `INSERT INTO lecturer (staff_no, full_name, email, department, phone, password_hash)
           VALUES ($1, $2, $3, $4, $5, $6)`, params);
      } else {
        // COALESCE keeps the old password when no new one was typed.
        await db.run(
          `UPDATE lecturer SET staff_no = $1, full_name = $2, email = $3, department = $4, phone = $5,
                  password_hash = COALESCE($6, password_hash)
           WHERE lecturer_id = $7`, [...params, id]);
      }
      return redirectWithMessage(req, res, next, LIST, 'success', `${values.full_name} was saved.`);
    } catch (error) {
      errors.form = friendlyDbError(error);
    }
  }
  showForm(res, id, values, errors);
}

router.post('/', (req, res, next) => save(req, res, next, null));

router.post('/:id', (req, res, next) => {
  const id = parseId(req.params.id);
  return id ? save(req, res, next, id) : next();
});

router.post('/:id/delete', (req, res, next) => deleteRecord(req, res, next, {
  sql: 'DELETE FROM lecturer WHERE lecturer_id = $1',
  params: [parseId(req.params.id)],
  name: 'The lecturer',
  inUseMessage: 'This lecturer supervises a project or has given an evaluation, so the record cannot be deleted.',
  backTo: LIST,
}));

module.exports = router;
