// helpers.js - code that the admin pages share.
//
// All four management pages work in the same way:
//   GET  /admin/things            list
//   GET  /admin/things/new        empty form
//   POST /admin/things            save a new record
//   GET  /admin/things/:id/edit   form filled with one record
//   POST /admin/things/:id        save the changes
//   POST /admin/things/:id/delete delete

const bcrypt = require('bcrypt');
const db = require('../../db');
const { FOREIGN_KEY_ERROR } = require('../../middleware/errors');
const { redirectWithMessage } = require('../../utils/flash');

/**
 * Run a DELETE and go back to the list. When other records still use this one,
 * PostgreSQL refuses (foreign key) and the admin sees inUseMessage.
 */
async function deleteRecord(req, res, next, { sql, params, name, inUseMessage, backTo }) {
  let type = 'success';
  let message = `${name} was deleted.`;
  try {
    const deleted = await db.run(sql, params);
    if (deleted === 0) {
      type = 'error';
      message = `${name} was not found.`;
    }
  } catch (error) {
    if (error.code !== FOREIGN_KEY_ERROR) {
      throw error;
    }
    type = 'error';
    message = inUseMessage;
  }
  redirectWithMessage(req, res, next, backTo, type, message);
}

/**
 * Read and check the password field. A new account needs a password. When
 * editing, an empty field keeps the old one (hash is null).
 * Returns { hash, error }.
 */
async function readPassword(body, isNew) {
  const password = typeof body.password === 'string' ? body.password : '';
  if (password === '' && !isNew) {
    return { hash: null, error: '' };
  }
  // bcrypt uses only the first 72 bytes of a password.
  if (password.length < 8 || Buffer.byteLength(password) > 72) {
    return { hash: null, error: 'The password must have 8 to 72 characters.' };
  }
  return { hash: await bcrypt.hash(password, 10), error: '' };
}

module.exports = { deleteRecord, readPassword };
