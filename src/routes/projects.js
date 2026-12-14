// projects.js - Project Repository (list, search, export) and Project Details.

const express = require('express');
const db = require('../db');
const { requireLogin, requireRole } = require('../middleware/auth');
const { PROJECT_STATUSES, text, parseId } = require('../utils/validation');
const { getProject, getStudentProjects, getMembers, getSubmissions, getEvaluations } = require('../utils/queries');

const router = express.Router();

// All three roles can see all projects.
router.use('/projects', requireLogin, requireRole('student', 'lecturer', 'admin'));

const PROJECTS_PER_PAGE = 10;

/** Read the search box and the three lists from the address. */
function readFilters(query) {
  return {
    search: text(query, 'search'),
    category: text(query, 'category'),
    status: PROJECT_STATUSES.includes(text(query, 'status')) ? text(query, 'status') : '',
    supervisor: parseId(text(query, 'supervisor')),
  };
}

/**
 * Build the WHERE part of the query. Only our own text goes into the SQL.
 * Each user value goes into params and is replaced by $1, $2, ...
 */
function buildWhere(filters) {
  const conditions = [];
  const params = [];

  if (filters.search) {
    // % and _ have a special meaning in LIKE, so put a backslash before them.
    params.push(`%${filters.search.replace(/[\\%_]/g, '\\$&')}%`);
    const number = params.length;
    conditions.push(
      `(p.title ILIKE $${number}
        OR l.full_name ILIKE $${number}
        OR EXISTS (SELECT 1 FROM project_member pm
                   JOIN student s ON s.student_id = pm.student_id
                   WHERE pm.project_id = p.project_id AND s.full_name ILIKE $${number}))`);
  }
  if (filters.category) {
    params.push(filters.category);
    conditions.push(`p.category = $${params.length}`);
  }
  if (filters.status) {
    params.push(filters.status);
    conditions.push(`p.status = $${params.length}`);
  }
  if (filters.supervisor) {
    params.push(filters.supervisor);
    conditions.push(`p.supervisor_id = $${params.length}`);
  }
  return { where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '', params };
}

const selectProjects = (where) =>
  `SELECT p.project_id, p.title, p.description, p.category, p.status, l.full_name AS supervisor_name,
          (SELECT COUNT(*) FROM project_member pm WHERE pm.project_id = p.project_id) AS member_count,
          (SELECT ROUND(AVG(e.total_score), 2) FROM evaluation e WHERE e.project_id = p.project_id) AS avg_score
   FROM project p
   JOIN lecturer l ON l.lecturer_id = p.supervisor_id
   ${where}
   ORDER BY p.project_id`;

/** "/projects?status=Completed&page=2": an address that keeps the filters. */
function makeLink(path, filters, extra = {}) {
  const entries = Object.entries({ ...filters, ...extra }).filter(([, value]) => value);
  return entries.length > 0 ? `${path}?${new URLSearchParams(entries)}` : path;
}

// Interface 3: Project Repository
router.get('/projects', async (req, res) => {
  const filters = readFilters(req.query);
  const { where, params } = buildWhere(filters);

  const { count: total } = await db.one(
    `SELECT COUNT(*) FROM project p JOIN lecturer l ON l.lecturer_id = p.supervisor_id ${where}`, params);
  const pageCount = Math.max(1, Math.ceil(total / PROJECTS_PER_PAGE));
  const page = Math.min(parseId(text(req.query, 'page')) || 1, pageCount);
  const offset = (page - 1) * PROJECTS_PER_PAGE;

  const projects = await db.many(
    `${selectProjects(where)} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, PROJECTS_PER_PAGE, offset]);

  res.render('projects/list', {
    projects, filters, total, page, offset,
    isMyList: req.user.role === 'lecturer' && filters.supervisor === req.user.id,
    latest: await db.one('SELECT semester FROM project ORDER BY start_date DESC LIMIT 1'),
    categories: await db.many('SELECT DISTINCT category FROM project ORDER BY category'),
    supervisors: await db.many(
      `SELECT DISTINCT l.lecturer_id, l.full_name
       FROM lecturer l JOIN project p ON p.supervisor_id = l.lecturer_id ORDER BY l.full_name`),
    exportLink: makeLink('/projects/export', filters),
    previousLink: page > 1 ? makeLink('/projects', filters, { page: page - 1 }) : null,
    nextLink: page < pageCount ? makeLink('/projects', filters, { page: page + 1 }) : null,
  });
});

/** One value for a CSV file. */
function csvCell(value) {
  let cell = value === null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(cell)) {
    cell = `'${cell}`; // otherwise Excel would run it as a formula
  }
  return `"${cell.replaceAll('"', '""')}"`;
}

// "Export list": the same filtered list as a CSV file for Excel
router.get('/projects/export', async (req, res) => {
  const { where, params } = buildWhere(readFilters(req.query));
  const projects = await db.many(selectProjects(where), params);

  const rows = [
    ['No', 'Project title', 'Category', 'Supervisor', 'Members', 'Status', 'Average score'],
    ...projects.map((p) => [p.project_id, p.title, p.category, p.supervisor_name, p.member_count, p.status, p.avg_score]),
  ];
  res.attachment('projects.csv');
  // The first character tells Excel that the file is UTF-8.
  res.send(`﻿${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`);
});

// Interface 4: Project Details
router.get('/projects/:id', async (req, res, next) => {
  const projectId = parseId(req.params.id);
  const project = projectId && await getProject(projectId);
  if (!project) {
    return next(); // no such project: continue to the 404 page
  }

  const myProjects = req.user.role === 'student' ? await getStudentProjects(req.user.id) : [];
  res.render('projects/details', {
    project,
    members: await getMembers(projectId),
    submissions: await getSubmissions(projectId),
    evaluations: await getEvaluations(projectId),
    isMyProject: myProjects.some((row) => row.project_id === projectId),
  });
});

module.exports = router;
