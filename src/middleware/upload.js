// upload.js - receives an uploaded file with multer and checks it.
//
// Files go to storage/uploads/, which is outside public/. The only way to read
// them is /submissions/:id/download, and that route checks the login.

const crypto = require('crypto');
const { mkdirSync } = require('fs');
const fs = require('fs/promises');
const path = require('path');
const multer = require('multer');

const UPLOAD_FOLDER = path.join(__dirname, '..', '..', 'storage', 'uploads');
const MAX_FILE_MB = 20;

mkdirSync(UPLOAD_FOLDER, { recursive: true }); // the folder is not in git, so create it when needed

// Allowed extension -> its MIME type and the main part inside the file.
// DOCX and PPTX files are ZIP archives.
const FILE_TYPES = {
  '.pdf': { mime: 'application/pdf' },
  '.docx': {
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    mainPart: 'word/document.xml',
  },
  '.pptx': {
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    mainPart: 'ppt/presentation.xml',
  },
};

const getExtension = (fileName) => path.extname(fileName).toLowerCase();

/** multer reads file names as Latin-1. Turn them into normal UTF-8 text again. */
const originalName = (file) => Buffer.from(file.originalname, 'latin1').toString('utf8');

const storage = multer.diskStorage({
  destination: UPLOAD_FOLDER,
  // A random name on disk: no duplicates, and nothing typed by the user.
  filename: (req, file, done) => {
    done(null, crypto.randomBytes(16).toString('hex') + getExtension(file.originalname));
  },
});

/** First check, before the file is saved: extension and MIME type. */
function fileFilter(req, file, done) {
  const type = FILE_TYPES[getExtension(file.originalname)];
  if (!type) {
    req.uploadError = 'Only PDF, DOCX and PPTX files are allowed.';
  } else if (file.mimetype !== type.mime && file.mimetype !== 'application/octet-stream') {
    // Some browsers send "octet-stream" for Office files when Office is not
    // installed. That is fine, because hasCorrectContent() looks inside the file.
    req.uploadError = 'The type of this file does not match its extension.';
  }
  done(null, !req.uploadError);
}

const uploadOneFile = multer({
  storage,
  fileFilter,
  limits: { fileSize: MAX_FILE_MB * 1024 * 1024, files: 1, fields: 10, fieldSize: 20 * 1024 },
}).single('file');

/**
 * Receive the upload form. A problem with the file does not stop the request:
 * the message goes to req.uploadError, so the route can show it above the form.
 */
function receiveFile(req, res, next) {
  uploadOneFile(req, res, (error) => {
    req.body = req.body || {};
    if (error instanceof multer.MulterError) {
      req.uploadError = error.code === 'LIMIT_FILE_SIZE'
        ? `The file is too large. The maximum is ${MAX_FILE_MB} MB.`
        : 'The upload was not accepted. Please try again.';
      return next();
    }
    next(error);
  });
}

/**
 * Second check, after the file is saved: is the content really what the
 * extension says? The extension and the MIME type can be faked, the content not.
 */
async function hasCorrectContent(file) {
  const content = await fs.readFile(file.path);
  const type = FILE_TYPES[getExtension(file.filename)];
  if (!type.mainPart) {
    return content.subarray(0, 5).toString('latin1') === '%PDF-';
  }
  // A ZIP file starts with "PK" 3 4 and has the names of its parts as plain text.
  return content.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 3, 4])) && content.includes(type.mainPart);
}

/** Returns a message for the user, or '' when the uploaded file is fine. */
async function findFileProblem(req) {
  if (req.uploadError) {
    return req.uploadError;
  }
  if (!req.file) {
    return 'Please choose a file to upload.';
  }
  if (req.file.size === 0) {
    return 'The file is empty.';
  }
  if (originalName(req.file).length > 150) { // submission.file_name is VARCHAR(150)
    return 'The file name is too long. Please rename the file (maximum 150 characters).';
  }
  if (!(await hasCorrectContent(req.file))) {
    return `The content of this file is not a real ${getExtension(req.file.filename).slice(1).toUpperCase()} document.`;
  }
  return '';
}

/** Delete the uploaded file again when the submission is not accepted. */
async function removeUploadedFile(req) {
  if (req.file) {
    await fs.rm(req.file.path, { force: true });
    req.file = undefined;
  }
}

module.exports = {
  UPLOAD_FOLDER, MAX_FILE_MB, FILE_TYPES, getExtension, originalName, receiveFile, findFileProblem, removeUploadedFile,
};
