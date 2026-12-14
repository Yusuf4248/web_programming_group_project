// programmes.js - list, add, edit and delete programmes.

const express = require('express');
const db = require('../../db');
const { friendlyDbError } = require('../../middleware/errors');
const { redirectWithMessage } = require('../../utils/flash');
const { parseId, readForm, hasErrors } = require('../../utils/validation');
const { deleteRecord } = require('./helpers');

const router = express.Router();
const LIST = '/admin/programmes';

router.get('/', async (req, res) => {
  res.render('admin/programmes', {
    programmes: await db.many(
      `SELECT p.*, (SELECT COUNT(*) FROM student s WHERE s.programme_id = p.programme_id) AS student_count
       FROM programme p ORDER BY p.programme_code`),
  });
});

function showForm(res, id, values, errors = {}) {
  res.status(hasErrors(errors) ? 422 : 200).render('admin/programme-form', { id, values, errors });
}

router.get('/new', (req, res) => showForm(res, null, {}));

router.get('/:id/edit', async (req, res, next) => {
  const id = parseId(req.params.id);
  const programme = id && await db.one('SELECT * FROM programme WHERE programme_id = $1', [id]);
  return programme ? showForm(res, id, programme) : next();
});

/** Save a new programme (id is null) or the changes of an existing one. */
async function save(req, res, next, id) {
  const { values, errors } = readForm(req.body, {
    programme_code: ['Code', 10, true],
    programme_name: ['Name', 100, true],
    duration_months: ['Duration', 2, true],
  });
  values.programme_code = values.programme_code.toUpperCase();
  if (!errors.duration_months && !parseId(values.duration_months)) {
    errors.duration_months = 'Duration must be a whole number above 0.';
  }

  if (!hasErrors(errors)) {
    const params = [values.programme_code, values.programme_name, values.duration_months];
    try {
      if (id === null) {
        await db.run('INSERT INTO programme (programme_code, programme_name, duration_months) VALUES ($1, $2, $3)', params);
      } else {
        await db.run(
          'UPDATE programme SET programme_code = $1, programme_name = $2, duration_months = $3 WHERE programme_id = $4',
          [...params, id]);
      }
      return redirectWithMessage(req, res, next, LIST, 'success', `Programme ${values.programme_code} was saved.`);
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
  sql: 'DELETE FROM programme WHERE programme_id = $1',
  params: [parseId(req.params.id)],
  name: 'The programme',
  inUseMessage: 'This programme still has students, so it cannot be deleted. Move the students to another programme first.',
  backTo: LIST,
}));

module.exports = router;
