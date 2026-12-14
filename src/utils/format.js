// format.js - functions that the templates use to show dates, names and colours.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-09-07" -> "7 Sep 2026" */
function formatDate(value) {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** "2026-11-02 21:40:00" -> "2 Nov 2026, 9:40 PM" */
function formatDateTime(value) {
  const [hour, minute] = value.slice(11, 16).split(':');
  return `${formatDate(value)}, ${hour % 12 || 12}:${minute} ${hour < 12 ? 'AM' : 'PM'}`;
}

/** Today in Malaysia as "YYYY-MM-DD". */
function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }).format(new Date());
}

/** "2026/2027 S3" -> "Semester 3, 2026/2027" */
function formatSemester(value) {
  const match = value.match(/^(\d{4}\/\d{4}) S(\d)$/);
  return match ? `Semester ${match[2]}, ${match[1]}` : value;
}

/** "86.00" -> "86" and "67.50" -> "67.5" (pg returns NUMERIC columns as text) */
function formatScore(value) {
  return String(Number(value));
}

/** "Dr. Nurul Huda binti Ismail" -> "Dr. Nurul Huda" */
function shortName(name) {
  return name.split(/ (?:binti|bin|a\/p|a\/l) /i)[0];
}

/** "Dr. Nurul Huda binti Ismail" -> "NH" (first and last word, without the title) */
function initials(name) {
  const words = shortName(name).replace(/^(Dr|Mr|Ms|Mrs|Prof)\.? +/i, '').split(/\s+/);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : [words[0]];
  return letters.map((word) => word.charAt(0)).join('').toUpperCase();
}

/** Long text for a table: cut it and add "…". */
function shorten(value, length) {
  return value.length > length ? `${value.slice(0, length - 1).trimEnd()}…` : value;
}

// ---------- Colours of the pills (see .pill-... in style.css) ----------

function statusColour(status) {
  return { Completed: 'green', 'Under Evaluation': 'blue', 'In Progress': 'amber', Submitted: 'teal' }[status] || 'grey';
}

function typeColour(type) {
  return { Proposal: 'teal', 'Progress Report': 'amber', 'Final Report': 'blue' }[type] || 'grey';
}

function gradeColour(grade) {
  return { A: 'green', B: 'blue', C: 'amber' }[grade.charAt(0)] || 'red';
}

function roleColour(role) {
  return role === 'Team Leader' ? 'teal' : 'blue';
}

module.exports = {
  formatDate, formatDateTime, today, formatSemester, formatScore, shortName, initials, shorten,
  statusColour, typeColour, gradeColour, roleColour,
};
