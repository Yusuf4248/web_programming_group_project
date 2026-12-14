// validation.js - reads and checks user input. Nothing from a form or an
// address is used before it went through one of these functions.

// These lists must match the CHECK constraints in sql/01_schema_and_data.sql.
const SUBMISSION_TYPES = ['Proposal', 'Progress Report', 'Final Report', 'Presentation Slides'];
const PROJECT_STATUSES = ['In Progress', 'Submitted', 'Under Evaluation', 'Completed'];

const MAX_ID = 2147483647; // largest PostgreSQL INTEGER

/**
 * One text value from req.body or req.query, without spaces around it.
 * Returns '' for a missing value, a list (?a=1&a=2) or text with a NUL
 * character, which PostgreSQL cannot store.
 */
function text(source, name) {
  const value = source ? source[name] : '';
  return typeof value === 'string' && !value.includes('\0') ? value.trim() : '';
}

/** A positive whole number such as an id, or null when it is not valid. */
function parseId(value) {
  return /^\d{1,10}$/.test(value) && Number(value) >= 1 && Number(value) <= MAX_ID ? Number(value) : null;
}

/** A score like "47" or "47.5" between 0 and maximum, or null when it is not valid. */
function parseScore(value, maximum) {
  return /^\d{1,2}(\.\d{1,2})?$/.test(value) && Number(value) <= maximum ? Number(value) : null;
}

/** True for a real calendar date written as YYYY-MM-DD (so not 2026-02-31). */
function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Simple email check: something@something.something, without spaces. */
function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/**
 * Read several text fields and check if they are filled in and not too long.
 * rules: { field: [label, maximum length, required] }
 * Returns { values, errors }. The form is fine when errors is empty.
 */
function readForm(body, rules) {
  const values = {};
  const errors = {};
  for (const [name, [label, maxLength, required]] of Object.entries(rules)) {
    values[name] = text(body, name);
    if (required && values[name] === '') {
      errors[name] = `${label} is required.`;
    } else if (values[name].length > maxLength) {
      errors[name] = `${label} can have at most ${maxLength} characters.`;
    }
  }
  return { values, errors };
}

const hasErrors = (errors) => Object.keys(errors).length > 0;

module.exports = {
  SUBMISSION_TYPES, PROJECT_STATUSES, text, parseId, parseScore, isValidDate, isEmail, readForm, hasErrors,
};
