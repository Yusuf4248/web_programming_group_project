// submissions.js - Submit Work (upload) and the download of submitted files.

const express = require('express');
const fs = require('fs');
const path = require('path');
const db = require('../db');
const { requireLogin, requireRole } = require('../middleware/auth');
const { checkCsrf, UPLOAD_PATH } = require('../middleware/csrf');
const { friendlyDbError } = require('../middleware/errors');
const {
  UPLOAD_FOLDER, MAX_FILE_MB, FILE_TYPES, getExtension, originalName, receiveFile, findFileProblem, removeUploadedFile,
} = require('../middleware/upload');
const { redirectWithMessage } = require('../utils/flash');
const { getProject, getStudentProjects, getSubmissions } = require('../utils/queries');
const { SUBMISSION_TYPES, text, parseId } = require('../utils/validation');

const router = express.Router();

const MAX_NOTE_LENGTH = 1000;

/** Show the Submit Work page (Interface 5), also again after an error. */
async function showForm(res, myProjects, projectId, { type = '', note = '', error = '' } = {}) {
  const submissions = await getSubmissions(projectId);
  const submittedTypes = new Set(submissions.map((row) => row.submission_type));

  // Next version of each type. submit.js shows it; saveSubmission() decides it again.
  const nextVersions = Object.fromEntries(SUBMISSION_TYPES.map((name) => [name, 1]));
  for (const row of submissions) {
    nextVersions[row.submission_type] = Math.max(nextVersions[row.submission_type], row.version_no + 1);
  }

  // First choice in the list: the first type that is not submitted yet.
  const firstMissing = SUBMISSION_TYPES.find((name) => !submittedTypes.has(name)) || 'Final Report';

  res.status(error ? 422 : 200).render('student/submit', {
    myProjects,
    project: await getProject(projectId),
    submissions,
    submittedTypes,
    nextVersions,
    selectedType: SUBMISSION_TYPES.includes(type) ? type : firstMissing,
    filePrefix: `P${String(projectId).padStart(2, '0')}`, // P05
    note,
    error,
    maxNoteLength: MAX_NOTE_LENGTH,
    maxFileMb: MAX_FILE_MB,
  });
}

router.get('/submissions/new', requireLogin, requireRole('student'), async (req, res) => {
  const myProjects = await getStudentProjects(req.user.id);
  if (myProjects.length === 0) {
    return res.redirect('/student/dashboard'); // explains that there is no project
  }
  // Only the student's own projects. For any other id, use the newest own project.
  const wanted = parseId(text(req.query, 'project'));
  const project = myProjects.find((row) => row.project_id === wanted) || myProjects[0];
  await showForm(res, myProjects, project.project_id);
});

/**
 * Save the rows of one submission in a transaction. Returns the version number.
 */
function saveSubmission({ projectId, studentId, type, note, file }) {
  return db.transaction(async (client) => {
    // Lock the project row. When two members upload at the same moment, the
    // second one waits here, so they cannot get the same version number.
    await client.query('SELECT project_id FROM project WHERE project_id = $1 FOR UPDATE', [projectId]);

    const { rows: [{ version }] } = await client.query(
      `SELECT COALESCE(MAX(version_no), 0) + 1 AS version
       FROM submission WHERE project_id = $1 AND submission_type = $2`, [projectId, type]);

    const { rows: [{ submission_id: submissionId }] } = await client.query(
      `INSERT INTO submission (project_id, submitted_by, submission_type, file_name, submitted_at, version_no)
       VALUES ($1, $2, $3, $4, NOW() AT TIME ZONE 'Asia/Kuala_Lumpur', $5)
       RETURNING submission_id`, [projectId, studentId, type, originalName(file), version]);

    await client.query(
      'INSERT INTO submission_file (submission_id, stored_name, note) VALUES ($1, $2, $3)',
      [submissionId, file.filename, note || null]);

    // The final report tells the lecturers that the project is ready to evaluate.
    if (type === 'Final Report') {
      await client.query(
        "UPDATE project SET status = 'Submitted' WHERE project_id = $1 AND status = 'In Progress'", [projectId]);
    }
    return version;
  });
}

// The order matters: login and role first (strangers cannot upload), then multer
// reads the form, and only then the CSRF token in the form can be checked.
router.post(UPLOAD_PATH, requireLogin, requireRole('student'), receiveFile, checkCsrf, async (req, res, next) => {
  const projectId = parseId(text(req.body, 'project_id'));
  const type = text(req.body, 'submission_type');
  const note = text(req.body, 'note');

  // Never trust the form: is this really the student's own project?
  const myProjects = await getStudentProjects(req.user.id);
  if (!myProjects.some((row) => row.project_id === projectId)) {
    await removeUploadedFile(req);
    return res.status(403).render('errors/403', { message: 'You can only upload files for your own project.' });
  }

  let error = '';
  if (!SUBMISSION_TYPES.includes(type)) {
    error = 'Please choose a submission type.';
  } else if (note.length > MAX_NOTE_LENGTH) {
    error = `The note is too long (maximum ${MAX_NOTE_LENGTH} characters).`;
  } else {
    error = await findFileProblem(req);
  }

  if (!error) {
    try {
      const version = await saveSubmission({ projectId, studentId: req.user.id, type, note, file: req.file });
      return redirectWithMessage(req, res, next, `/submissions/new?project=${projectId}`,
        'success', `${type} version ${version} was submitted.`);
    } catch (dbError) {
      error = friendlyDbError(dbError);
    }
  }

  await removeUploadedFile(req);
  await showForm(res, myProjects, projectId, { type, note, error });
});

// Every logged-in user can download. The address holds only the submission id.
// The name on disk comes from the database, so nobody can ask for other files.
router.get('/submissions/:id/download', requireLogin, requireRole('student', 'lecturer', 'admin'), async (req, res, next) => {
  const submissionId = parseId(req.params.id);
  const row = submissionId && await db.one(
    `SELECT sb.file_name, f.stored_name
     FROM submission sb JOIN submission_file f ON f.submission_id = sb.submission_id
     WHERE sb.submission_id = $1`, [submissionId]);

  const filePath = row && path.join(UPLOAD_FOLDER, path.basename(row.stored_name));
  if (!filePath || !fs.existsSync(filePath)) {
    return res.status(404).render('errors/404', { message: 'No file is stored for this submission.' });
  }

  // PDF files open in the browser, the other types are saved.
  const extension = getExtension(row.stored_name);
  res.attachment(row.file_name); // writes the original name safely into the header
  if (extension === '.pdf') {
    res.set('Content-Disposition', res.get('Content-Disposition').replace('attachment', 'inline'));
  }
  res.set('Content-Type', FILE_TYPES[extension].mime);
  res.set('Cache-Control', 'private, no-store');

  const stream = fs.createReadStream(filePath);
  stream.on('error', next);
  stream.pipe(res);
});

// Something failed after the file was saved (for example a wrong CSRF token):
// delete the file, then let the central error handler show the page.
router.use(async (error, req, res, next) => {
  await removeUploadedFile(req);
  next(error);
});

module.exports = router;
