// grade.js - the grade scale and the calculation of the total score.

const MAX_REPORT_SCORE = 60;
const MAX_PRESENTATION_SCORE = 40;

// [lowest total, grade], from the highest to the lowest.
// The evaluation page gives this list to evaluate.js, so it exists only once.
const GRADE_SCALE = [
  [80, 'A'], [75, 'A-'], [70, 'B+'], [65, 'B'], [60, 'B-'],
  [55, 'C+'], [50, 'C'], [40, 'D'], [0, 'F'],
];

/** The grade for a total score from 0 to 100. */
function gradeFor(total) {
  return GRADE_SCALE.find(([minimum]) => Number(total) >= minimum)[1];
}

/**
 * Report + presentation, rounded to 2 decimals like the database column.
 * Without rounding, 0.1 + 0.2 would give 0.30000000000000004.
 */
function totalScore(report, presentation) {
  return Math.round((report + presentation) * 100) / 100;
}

module.exports = { GRADE_SCALE, MAX_REPORT_SCORE, MAX_PRESENTATION_SCORE, gradeFor, totalScore };
