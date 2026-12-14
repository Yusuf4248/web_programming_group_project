# Foundation Final Semester Project Repository

FCC134 Introduction to Web Programming, Project A
Albukhary International University (AIU)

A website where foundation students submit their final semester projects, and lecturers supervise and grade them.
It is written in plain JavaScript with Node.js, Express and EJS templates, and it uses a PostgreSQL database.

## Demo logins

| Role | Login | Password |
|---|---|---|
| Student | `AIU25102001` | `password123` |
| Lecturer | `STF1021` | `password123` |
| Admin | `admin` | `password123` |

All other sample students and lecturers have the same password. `AIU25102008` is a good student for testing an upload, because that project is still in progress.

## Setup on macOS

Run the commands in Terminal, inside the project folder.

### 1. Install Node.js and PostgreSQL

You need Node.js 22 or newer. Check it with `node -v`.

```bash
brew install node@22 && brew link node@22
brew install postgresql@17
brew services start postgresql@17
```

Skip the PostgreSQL lines if PostgreSQL is already installed with pgAdmin. Node.js can also be downloaded from <https://nodejs.org> (choose LTS).

### 2. Install the packages

```bash
npm install
```

### 3. Create the database

**With pgAdmin**

1. Create a database named `fcc134_aiu25101154_projecta`. Skip this if you already have it from Part B.
2. Open the Query Tool on that database and run these files in this order:
   1. `sql/01_schema_and_data.sql`: the 7 tables and the sample data. Skip it if you already ran the Part B script. **It deletes and recreates the 7 tables.**
   2. `sql/02_auth.sql`: what the website needs besides the 7 tables

**Or in Terminal**

```bash
createdb -h localhost -U postgres fcc134_aiu25101154_projecta
psql -h localhost -U postgres -d fcc134_aiu25101154_projecta -f sql/01_schema_and_data.sql
psql -h localhost -U postgres -d fcc134_aiu25101154_projecta -f sql/02_auth.sql
```

- With Homebrew PostgreSQL, the user is your Mac user name instead of `postgres`, and there is no password.
- If `psql` is not found, use the full path: `/Library/PostgreSQL/17/bin/psql` (pgAdmin installer) or `/opt/homebrew/opt/postgresql@17/bin/psql` (Homebrew).

If you run file 01 again later, also run file 02 and `npm run seed` again.

### 4. Settings

If there is no `.env` file yet, copy the example with `cp .env.example .env`. Then open `.env` and write:

- `DB_USER` and `DB_PASSWORD`: your PostgreSQL login
- `SESSION_SECRET`: a long random text. This command makes one:
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

### 5. Set the demo passwords

```bash
npm run seed
```

Optional: the sample data has file names but no real files. This makes a small placeholder PDF for each one, so the "Open" links work:

```bash
npm run seed:files
```

The sample `P03_Slides_v1.pptx` has no placeholder, so it shows as plain text or "No file".

### 6. Start the website

```bash
npm run dev
```

Open <http://localhost:3000>. Press `Ctrl + C` in Terminal to stop it. The server restarts by itself when a file in `src/` changes.

## Pages

| Page | Address | Who |
|---|---|---|
| Login, log out | `/login`, `/logout` | everyone |
| Student Dashboard | `/student/dashboard` | student |
| Submit Work | `/submissions/new` | student |
| Evaluation Results | `/student/results` | student |
| Project Repository | `/projects` | all roles |
| Project Details | `/projects/:id` | all roles |
| Download | `/submissions/:id/download` | all roles |
| Profile | `/profile` | all roles |
| Lecturer Dashboard | `/lecturer/dashboard` | lecturer |
| Evaluate Projects | `/evaluate`, `/evaluate/:projectId` | lecturer |
| Submissions Inbox | `/lecturer/submissions` | lecturer |
| Admin dashboard | `/admin` | admin |
| Manage records | `/admin/programmes`, `/students`, `/lecturers`, `/projects` | admin |
| Team members | `/admin/projects/:id/members` | admin |

## Folders

```
src/
  app.js            sets up Express; shows the order of all steps
  db.js             PostgreSQL connection pool and query functions
  middleware/       code that runs before a page
    auth.js           who is logged in, requireLogin, requireRole
    csrf.js           secret token for forms
    upload.js         receives and checks uploaded files
    errors.js         404 page, central error handler, database messages
  routes/           one file per part of the website
    auth.js, student.js, projects.js, submissions.js, lecturer.js, admin.js
    admin/            programmes, students, lecturers, projects
  utils/            small helpers
    grade.js          grade scale and total score
    validation.js     reads and checks user input
    format.js         dates, names and colours for the templates
    queries.js        SELECT queries used by several pages
    progress.js       progress stages of a project
    flash.js          one-time messages
views/              EJS templates (partials/ = shared parts)
public/             CSS and browser JavaScript
sql/                database scripts
scripts/            npm run seed, npm run seed:files
storage/uploads/    uploaded files (outside public/)
```

## How it works

**A request, step by step.** `src/app.js` runs these steps in order: security headers, static files, form fields, session, logged-in user, CSRF check, the route, and at the end the 404 page or the error handler.

**Database.** The 7 original tables are not changed, except for the `password_hash` column in `student` and `lecturer`. `sql/02_auth.sql` adds three tables:

- `admin_user`: administrator accounts
- `session`: login sessions, used by the `connect-pg-simple` package
- `submission_file`: the random name of each uploaded file on disk, and the student's optional note

**Progress stages.** Proposal, Progress Report and Final Report are done when that file was submitted. Evaluation is done when the project has an evaluation and its status is Completed. If a later stage is done, the earlier ones count as done too.

**Project status.**

1. A new project is *In Progress*.
2. When a student uploads the Final Report, it becomes *Submitted* and lecturers see it under "Waiting for my evaluation".
3. After the first evaluation it becomes *Under Evaluation*.
4. The admin sets it to *Completed* when all markers are finished.

**Evaluation.** Any lecturer can evaluate a project, not only the supervisor, because projects have a second marker. Each lecturer has one evaluation per project and can update it. "Save draft" keeps the form only in the lecturer's own browser.

## Security

| Risk | Protection | Where |
|---|---|---|
| SQL injection | Parameters (`$1`, `$2`) for all values | `src/db.js`, all routes |
| Cross-site scripting (XSS) | `<%= %>` escapes all output; inline scripts are blocked by `helmet` | `views/`, `src/app.js` |
| Forged forms (CSRF) | Secret token in every POST form | `src/middleware/csrf.js` |
| Stolen passwords | Only bcrypt hashes are stored | `scripts/seed-passwords.js` |
| Session fixation | `req.session.regenerate()` after login | `src/routes/auth.js` |
| Stolen session cookie | `httpOnly` and `sameSite` cookie | `src/app.js` |
| Opening another role's page | `requireLogin` and `requireRole` on every route | `src/middleware/auth.js` |
| Dangerous uploads | Extension, MIME type, real content and size are checked; random file name; saved outside `public/` | `src/middleware/upload.js` |
| Changed scores | The server calculates the total and grade again | `src/routes/lecturer.js` |
| Leaked error details | Friendly page for the user, real error in the log only | `src/middleware/errors.js` |

`<%- %>` (output without escaping) is used only to include our own template files, never for user data.

## Common problems

| Problem | Solution |
|---|---|
| "Something went wrong" on every page | Read the error in the Terminal window. Usually the password in `.env` is wrong, PostgreSQL is not running, or a file in `sql/` was not run. |
| "Wrong matric number or password" for a correct login | Check the role tab, then run `npm run seed` again. |
| `SESSION_SECRET is missing` | There is no `.env` file. See step 4. |
| `Cannot start on port 3000` | Another program uses the port. Change `PORT` in `.env`. |
