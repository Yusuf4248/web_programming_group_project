// students.js - list, add, edit and delete students.

const express = require('express');
const db = require('../../db');
const { friendlyDbError } = require('../../middleware/errors');
const { redirectWithMessage } = require('../../utils/flash');
const { text, readForm, isEmail, hasErrors } = require('../../utils/validation');
const { deleteRecord, readPassword } = require('./helpers');

const router = express.Router();
const LIST = '/admin/students';

router.get('/', async (req, res) => {
  res.render('admin/students', {
    students: await db.many(
      `SELECT s.student_id, s.full_name, s.email, s.phone, s.intake, p.programme_code
       FROM student s JOIN programme p ON p.programme_id = s.programme_id
       ORDER BY s.student_id`),
  });
});

/** Choices for the programme list in the form. */
function getProgrammeOptions() {
  return db.many(
    `SELECT programme_id AS value, programme_code || ' – ' || programme_name AS text
     FROM programme ORDER BY programme_code`);
}

async function showForm(res, id, values, errors = {}) {
  res.status(hasErrors(errors) ? 422 : 200).render('admin/student-form', {
    id, values, errors, programmes: await getProgrammeOptions(),
  });
}

router.get('/new', (req, res) => showForm(res, null, {}));

// The id of a student is the matric number, so it is text and not a number.
router.get('/:id/edit', async (req, res, next) => {
  const student = await db.one(
    'SELECT student_id, programme_id, full_name, email, phone, intake FROM student WHERE student_id = $1', [text(req.params, 'id')]);
  return student ? showForm(res, student.student_id, student) : next();
});

/** Save a new student (id is null) or the changes of an existing one. */
async function save(req, res, next, id) {
  const { values, errors } = readForm(req.body, {
    student_id: ['Matric number', 12, id === null],
    full_name: ['Full name', 100, true],
    email: ['Email', 100, true],
    phone: ['Phone', 20, false],
    intake: ['Intake', 20, true],
    programme_id: ['Programme', 10, true],
  });
  // Other tables use the matric number, so it cannot be changed later.
  values.student_id = id === null ? values.student_id.toUpperCase() : id;

  if (!errors.student_id && !/^[A-Z0-9]+$/.test(values.student_id)) {
    errors.student_id = 'Use letters and numbers only, for example AIU25102001.';
  }
  if (!errors.email && !isEmail(values.email)) {
    errors.email = 'This is not a valid email address.';
  }
  const programmes = await getProgrammeOptions();
  if (!errors.programme_id && !programmes.some((row) => String(row.value) === values.programme_id)) {
    errors.programme_id = 'Choose a programme from the list.';
  }
  const password = await readPassword(req.body, id === null);
  if (password.error) {
    errors.password = password.error;
  }

  if (!hasErrors(errors)) {
    const params = [values.programme_id, values.full_name, values.email, values.phone || null, values.intake,
      password.hash, values.student_id];
    try {
      if (id === null) {
        await db.run(
          `INSERT INTO student (programme_id, full_name, email, phone, intake, password_hash, student_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`, params);
      } else {
        // COALESCE keeps the old password when no new one was typed.
        await db.run(
          `UPDATE student SET programme_id = $1, full_name = $2, email = $3, phone = $4, intake = $5,
                  password_hash = COALESCE($6, password_hash)
           WHERE student_id = $7`, params);
      }
      return redirectWithMessage(req, res, next, LIST, 'success', `${values.full_name} was saved.`);
    } catch (error) {
      errors.form = friendlyDbError(error);
    }
  }
  await showForm(res, id, values, errors);
}

router.post('/', (req, res, next) => save(req, res, next, null));
router.post('/:id', (req, res, next) => save(req, res, next, text(req.params, 'id')));

router.post('/:id/delete', (req, res, next) => deleteRecord(req, res, next, {
  sql: 'DELETE FROM student WHERE student_id = $1',
  params: [text(req.params, 'id')],
  name: 'The student',
  inUseMessage: 'This student belongs to a project or has submitted files, so the record cannot be deleted.',
  backTo: LIST,
}));

module.exports = router;
