// queries.js - SELECT queries that more than one page needs.

const db = require('../db');

/** One project with its supervisor and average score, or null. */
function getProject(projectId) {
  return db.one(
    `SELECT p.*, l.full_name AS supervisor_name, l.email AS supervisor_email,
            l.department AS supervisor_department,
            (SELECT ROUND(AVG(e.total_score), 2) FROM evaluation e
             WHERE e.project_id = p.project_id) AS avg_score
     FROM project p
     JOIN lecturer l ON l.lecturer_id = p.supervisor_id
     WHERE p.project_id = $1`, [projectId]);
}

/** The projects of one student, newest first. Normally this is one project. */
function getStudentProjects(studentId) {
  return db.many(
    `SELECT p.project_id, p.title
     FROM project p
     JOIN project_member pm ON pm.project_id = p.project_id
     WHERE pm.student_id = $1
     ORDER BY p.start_date DESC, p.project_id DESC`, [studentId]);
}

/** Team members of a project. The team leader comes first. */
function getMembers(projectId) {
  return db.many(
    `SELECT pm.member_id, pm.member_role, pm.joined_date, s.student_id, s.full_name
     FROM project_member pm
     JOIN student s ON s.student_id = pm.student_id
     WHERE pm.project_id = $1
     ORDER BY (pm.member_role = 'Team Leader') DESC, pm.member_id`, [projectId]);
}

/** Submissions of a project, newest first. stored_name is null when no file is saved. */
function getSubmissions(projectId) {
  return db.many(
    `SELECT sb.*, s.full_name AS student_name, f.stored_name, f.note
     FROM submission sb
     JOIN student s ON s.student_id = sb.submitted_by
     LEFT JOIN submission_file f ON f.submission_id = sb.submission_id
     WHERE sb.project_id = $1
     ORDER BY sb.submitted_at DESC, sb.submission_id DESC`, [projectId]);
}

/** Latest submissions of all projects that a lecturer supervises. */
function getSupervisedSubmissions(lecturerId, limit) {
  return db.many(
    `SELECT sb.*, p.title, s.full_name AS student_name, f.stored_name, f.note
     FROM submission sb
     JOIN project p ON p.project_id = sb.project_id
     JOIN student s ON s.student_id = sb.submitted_by
     LEFT JOIN submission_file f ON f.submission_id = sb.submission_id
     WHERE p.supervisor_id = $1
     ORDER BY sb.submitted_at DESC, sb.submission_id DESC
     LIMIT $2`, [lecturerId, limit]);
}

/** Evaluations of a project, in the order they were made. */
function getEvaluations(projectId) {
  return db.many(
    `SELECT ev.*, l.full_name AS evaluator_name
     FROM evaluation ev
     JOIN lecturer l ON l.lecturer_id = ev.evaluator_id
     WHERE ev.project_id = $1
     ORDER BY ev.evaluation_date, ev.evaluation_id`, [projectId]);
}

/**
 * Projects that wait for this lecturer: the work was handed in, and this
 * lecturer has not evaluated it yet. Any lecturer can be an evaluator.
 */
function getProjectsWaitingFor(lecturerId) {
  return db.many(
    `SELECT p.project_id, p.title, p.category, p.status, l.full_name AS supervisor_name
     FROM project p
     JOIN lecturer l ON l.lecturer_id = p.supervisor_id
     WHERE p.status IN ('Submitted', 'Under Evaluation')
       AND NOT EXISTS (SELECT 1 FROM evaluation ev
                       WHERE ev.project_id = p.project_id AND ev.evaluator_id = $1)
     ORDER BY p.project_id`, [lecturerId]);
}

module.exports = {
  getProject, getStudentProjects, getMembers, getSubmissions, getSupervisedSubmissions,
  getEvaluations, getProjectsWaitingFor,
};
