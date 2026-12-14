// app.js - sets up Express and starts the server.
// Every request goes through the steps below from top to bottom.

require('dotenv').config({ quiet: true }); // reads .env into process.env (must be first)

const path = require('path');
const express = require('express');
const helmet = require('helmet');
const session = require('express-session');
const PgSession = require('connect-pg-simple')(session);

const { pool } = require('./db');
const { loadUser } = require('./middleware/auth');
const { csrfForForms, csrfToken } = require('./middleware/csrf');
const { notFound, handleError } = require('./middleware/errors');
const format = require('./utils/format');
const { SUBMISSION_TYPES, PROJECT_STATUSES } = require('./utils/validation');
const { gradeFor } = require('./utils/grade');

if (!process.env.SESSION_SECRET) {
  console.error('SESSION_SECRET is missing. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

const app = express();

// ---------- Templates ----------
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '..', 'views'));

// Functions and lists that every template can use.
Object.assign(app.locals, format, { gradeFor, SUBMISSION_TYPES, PROJECT_STATUSES });

// ---------- 1. Security headers ----------
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      // Only our own JavaScript files may run. Inline scripts are blocked.
      styleSrc: ["'self'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      frameAncestors: ["'none'"],
      // The website runs on http://localhost, so do not force https.
      upgradeInsecureRequests: null,
    },
  },
}));

// ---------- 2. CSS, JavaScript and icons ----------
app.use(express.static(path.join(__dirname, '..', 'public')));

// ---------- 3. Form fields -> req.body ----------
app.use(express.urlencoded({ extended: false, limit: '50kb' }));

// ---------- 4. Session, stored in the "session" table ----------
app.use(session({
  name: 'fpr.sid',
  secret: process.env.SESSION_SECRET,
  store: new PgSession({ pool, tableName: 'session' }),
  resave: false,
  saveUninitialized: false, // no cookie until there is something to remember
  cookie: {
    httpOnly: true, // JavaScript in the browser cannot read the cookie
    sameSite: 'lax', // other websites cannot send it with a form
    secure: process.env.NODE_ENV === 'production', // https only on a real server
  },
}));

// ---------- 5. Logged-in user, CSRF token and one-time messages ----------
app.use(loadUser);
app.use((req, res, next) => {
  res.locals.csrfToken = () => csrfToken(req);
  res.locals.takeFlash = () => {
    const messages = req.session.flash || [];
    if (messages.length > 0) {
      delete req.session.flash; // show each message only once
    }
    return messages;
  };
  next();
});
app.use(csrfForForms);

// ---------- 6. Pages ----------
app.use(require('./routes/auth'));
app.use(require('./routes/student'));
app.use(require('./routes/projects'));
app.use(require('./routes/submissions'));
app.use(require('./routes/lecturer'));
app.use('/admin', require('./routes/admin'));

// ---------- 7. Nothing matched, or something failed ----------
app.use(notFound);
app.use(handleError);

const port = process.env.PORT || 3000;
app.listen(port, (error) => {
  if (error) {
    console.error(`Cannot start on port ${port}: ${error.message}`);
    process.exit(1);
  }
  console.log(`Foundation Project Repository: http://localhost:${port}`);
});
