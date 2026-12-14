// csrf.js - protects forms against requests that are forged by other websites.
//
// Each session has a secret token. Every POST form sends it in a hidden field
// (views/partials/csrf.ejs). Another website cannot read the token, so it
// cannot send a valid form in the name of our user.

const { csrfSync } = require('csrf-sync');

const { csrfSynchronisedProtection, generateToken } = csrfSync({
  getTokenFromRequest: (req) => req.body && req.body._csrf,
});

const UPLOAD_PATH = '/submissions';

/**
 * Checks the token of every POST form on the website.
 * The only exception is the upload form. Its fields can only be read by multer,
 * so routes/submissions.js runs checkCsrf itself, directly after multer.
 */
function csrfForForms(req, res, next) {
  if (req.method === 'POST' && req.path === UPLOAD_PATH) {
    return next();
  }
  return csrfSynchronisedProtection(req, res, next);
}

module.exports = {
  csrfForForms,
  checkCsrf: csrfSynchronisedProtection,
  csrfToken: generateToken,
  UPLOAD_PATH,
};
