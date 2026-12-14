// flash.js - shows a message once, on the next page.

/**
 * Save a message and go to another page. type is "success" or "error".
 * The session is saved first. Otherwise the next page could load before the
 * message is in the database.
 */
function redirectWithMessage(req, res, next, url, type, text) {
  req.session.flash = [{ type, text }];
  req.session.save((error) => (error ? next(error) : res.redirect(url)));
}

module.exports = { redirectWithMessage };
