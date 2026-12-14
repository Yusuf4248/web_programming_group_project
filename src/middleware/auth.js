// auth.js (middleware) - who is logged in, and who may open a page.

const db = require('../db');

// One query per role. The session holds only the role and the id.
const USER_QUERIES = {
  student: `SELECT s.student_id AS id, s.student_id AS login, s.full_name, s.email, s.phone, s.intake,
                   p.programme_code, p.programme_name
            FROM student s JOIN programme p ON p.programme_id = s.programme_id
            WHERE s.student_id = $1`,
  lecturer: `SELECT lecturer_id AS id, staff_no AS login, full_name, email, phone, department
             FROM lecturer WHERE lecturer_id = $1`,
  admin: 'SELECT admin_id AS id, username AS login, full_name FROM admin_user WHERE admin_id = $1',
};

/** The first page for each role. */
const DASHBOARDS = {
  student: '/student/dashboard',
  lecturer: '/lecturer/dashboard',
  admin: '/admin',
};

/**
 * Puts the logged-in user in req.user (for routes) and res.locals.user (for templates).
 * The user is read from the database on every request, so an account that the
 * admin deletes stops working at once.
 */
async function loadUser(req, res, next) {
  req.user = null;
  const { role, userId } = req.session;
  if (role) {
    const row = await db.one(USER_QUERIES[role], [userId]);
    if (row) {
      req.user = { ...row, role };
    }
  }
  res.locals.user = req.user;
  next();
}

/** Only logged-in users. Everybody else goes to the login page. */
function requireLogin(req, res, next) {
  if (!req.user) {
    return res.redirect('/login');
  }
  next();
}

/**
 * Only users with one of these roles. Use it after requireLogin:
 *   router.get('/evaluate', requireLogin, requireRole('lecturer'), ...)
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).render('errors/403', {
        message: 'Your account is not allowed to open this page.',
      });
    }
    next();
  };
}

module.exports = { loadUser, requireLogin, requireRole, DASHBOARDS };
