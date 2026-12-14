// auth.js (routes) - login, logout and the profile page.

const express = require('express');
const bcrypt = require('bcrypt');
const db = require('../db');
const { requireLogin, DASHBOARDS } = require('../middleware/auth');
const { text } = require('../utils/validation');

const router = express.Router();

const REMEMBER_ME_TIME = 30 * 24 * 60 * 60 * 1000; // 30 days in milliseconds

// What each role types in the first field.
const LOGIN_TABS = {
  student: { tab: 'Student', label: 'Matric number', example: 'AIU25102001' },
  lecturer: { tab: 'Lecturer', label: 'Staff number', example: 'STF1021' },
  admin: { tab: 'Admin', label: 'Username', example: 'admin' },
};

const ACCOUNT_QUERIES = {
  student: 'SELECT student_id AS id, password_hash FROM student WHERE student_id = $1',
  lecturer: 'SELECT lecturer_id AS id, password_hash FROM lecturer WHERE staff_no = $1',
  admin: 'SELECT admin_id AS id, password_hash FROM admin_user WHERE username = $1',
};

// Used when the account does not exist (see checkLogin).
const DUMMY_HASH = bcrypt.hashSync('no account has this password', 10);

/** Returns the account id when the password is correct, otherwise null. */
async function checkLogin(role, login, password) {
  // Matric and staff numbers are stored in capitals. Usernames are not changed.
  const account = await db.one(ACCOUNT_QUERIES[role], [role === 'admin' ? login : login.toUpperCase()]);

  // For an unknown account we still compare with a dummy hash. The answer then
  // takes the same time, so nobody can find out which IDs exist.
  const hash = (account && account.password_hash) || DUMMY_HASH;
  const isCorrect = await bcrypt.compare(password, hash);
  return isCorrect && account && account.password_hash ? account.id : null;
}

/** Numbers on the left side of the login page. */
function getCounts() {
  return db.one(`SELECT (SELECT COUNT(*) FROM project)  AS projects,
                        (SELECT COUNT(*) FROM lecturer) AS lecturers,
                        (SELECT COUNT(*) FROM student)  AS students`);
}

router.get('/', requireLogin, (req, res) => {
  res.redirect(DASHBOARDS[req.user.role]);
});

router.get('/login', async (req, res) => {
  if (req.user) {
    return res.redirect('/');
  }
  res.render('auth/login', {
    tabs: LOGIN_TABS, counts: await getCounts(), role: 'student', login: '', remember: false, error: '',
    showHelp: 'forgot' in req.query,
  });
});

router.post('/login', async (req, res, next) => {
  const role = Object.hasOwn(LOGIN_TABS, text(req.body, 'role')) ? text(req.body, 'role') : 'student';
  const login = text(req.body, 'login');
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const remember = text(req.body, 'remember') === '1';
  const fieldName = LOGIN_TABS[role].label.toLowerCase();

  let error = '';
  let userId = null;
  if (login === '' || password === '') {
    error = `Please enter your ${fieldName} and password.`;
  } else {
    userId = await checkLogin(role, login, password);
    if (userId === null) {
      // The same message for a wrong ID and a wrong password.
      error = `Wrong ${fieldName} or password. Check the selected role and try again.`;
    }
  }

  if (error !== '') {
    return res.status(401).render('auth/login', {
      tabs: LOGIN_TABS, counts: await getCounts(), role, login, remember, error, showHelp: false,
    });
  }

  // A new session id after login. An id that somebody knew before is useless
  // now (this stops "session fixation").
  req.session.regenerate((regenerateError) => {
    if (regenerateError) {
      return next(regenerateError);
    }
    req.session.role = role;
    req.session.userId = userId;
    if (remember) {
      req.session.cookie.maxAge = REMEMBER_ME_TIME; // otherwise it ends with the browser
    }
    // Save first, then redirect, so the next page already knows the user.
    req.session.save((saveError) => (saveError ? next(saveError) : res.redirect(DASHBOARDS[role])));
  });
});

// POST, not GET: a link on another website must not be able to log a user out.
router.post('/logout', requireLogin, (req, res, next) => {
  req.session.destroy((error) => {
    if (error) {
      return next(error);
    }
    res.clearCookie('fpr.sid');
    res.redirect('/login');
  });
});

router.get('/profile', requireLogin, (req, res) => {
  res.render('auth/profile');
});

module.exports = router;
