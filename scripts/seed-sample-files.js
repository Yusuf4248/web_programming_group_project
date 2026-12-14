// seed-sample-files.js - makes a small placeholder PDF for each sample
// submission, so the "Open" links work in a demonstration.
// (The sample data has file names only, not real files.)
// Run: npm run seed:files

require('dotenv').config({ quiet: true });
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const { pool, many, run } = require('../src/db');

const UPLOAD_FOLDER = path.join(__dirname, '..', 'storage', 'uploads');

/** Build a one-page PDF with a few lines of text. */
function makePdf(lines) {
  const textLines = lines.map((line) => `(${line.replace(/[()\\]/g, '\\$&')}) Tj T*`).join('\n');
  const content = `BT /F1 16 Tf 60 760 Td 26 TL\n${textLines}\nET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];

  let pdf = '%PDF-1.4\n';
  let positions = '';
  objects.forEach((object, index) => {
    positions += `${String(pdf.length).padStart(10, '0')} 00000 n \n`; // where this object starts
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  return `${pdf}xref\n0 6\n0000000000 65535 f \n${positions}`
    + `trailer << /Size 6 /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`;
}

async function seedFiles() {
  const rows = await many(
    `SELECT sb.submission_id, sb.file_name, sb.submission_type, sb.version_no, p.title
     FROM submission sb
     JOIN project p ON p.project_id = sb.project_id
     LEFT JOIN submission_file f ON f.submission_id = sb.submission_id
     WHERE f.submission_id IS NULL AND sb.file_name ILIKE '%.pdf'
     ORDER BY sb.submission_id`);

  await fs.mkdir(UPLOAD_FOLDER, { recursive: true });
  for (const row of rows) {
    const storedName = `${crypto.randomBytes(16).toString('hex')}.pdf`;
    await fs.writeFile(path.join(UPLOAD_FOLDER, storedName),
      makePdf([row.title, `${row.submission_type}, version ${row.version_no}`, 'Placeholder file for the sample data.']));
    await run('INSERT INTO submission_file (submission_id, stored_name) VALUES ($1, $2)', [row.submission_id, storedName]);
  }
  console.log(`${rows.length} placeholder files created.`);
}

seedFiles()
  .catch((error) => {
    console.error('Failed:', error.message || error.code);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
