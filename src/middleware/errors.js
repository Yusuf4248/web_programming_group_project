// errors.js - the 404 page, the central error handler and database messages.

/** Runs when no route matched the address. */
function notFound(req, res) {
  res.status(404).render('errors/404', { message: 'This page does not exist or was removed.' });
}

/**
 * The central error handler. Express sends every error here, also errors from
 * async routes. The visitor gets a friendly page and the details go to the log.
 */
// eslint-disable-next-line no-unused-vars -- Express needs all four parameters
function handleError(error, req, res, next) {
  if (res.headersSent) {
    return next(error); // the answer has started, so Express closes the connection
  }

  if (error.code === 'EBADCSRFTOKEN') {
    return res.status(403).render('errors/403', {
      message: 'This form has expired and was not sent. Please go back, refresh the page and try again.',
    });
  }

  // 4xx: the request itself was wrong, for example a broken address.
  if (error.status >= 400 && error.status < 500) {
    return res.status(error.status).render('errors/404', { message: 'The server could not understand this request.' });
  }

  console.error(error);
  res.status(500).render('errors/500', {
    message: 'The system could not complete your request. Please try again in a moment.',
  });
}

// PostgreSQL error codes (SQLSTATE)
const FOREIGN_KEY_ERROR = '23503';
const UNIQUE_ERROR = '23505';

const DATABASE_MESSAGES = {
  [FOREIGN_KEY_ERROR]: 'This record is still used by other records, so the change was not made.',
  [UNIQUE_ERROR]: 'A record with the same ID, code or email already exists.',
  23514: 'One of the values is outside the allowed range.',
  22001: 'One of the values is too long.',
};

/**
 * Turns a database error into a sentence for the user. An error that we do not
 * expect is thrown again, so the central handler logs it and shows the 500 page.
 */
function friendlyDbError(error) {
  const message = DATABASE_MESSAGES[error.code];
  if (!message) {
    throw error;
  }
  return message;
}

module.exports = { notFound, handleError, friendlyDbError, FOREIGN_KEY_ERROR, UNIQUE_ERROR };
