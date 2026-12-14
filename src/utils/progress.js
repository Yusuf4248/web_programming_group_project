// progress.js - works out the progress stages of a project.

/**
 * Returns [{ name, done }] for the four stages.
 * - A report stage is done when that file was submitted.
 * - Evaluation is done when there is an evaluation AND the project is Completed
 *   (before that, a second marker may still be working).
 * - When a later stage is done, the earlier ones count as done too.
 */
function progressStages(project, submissions, evaluations) {
  const isSubmitted = (type) => submissions.some((row) => row.submission_type === type);

  const stages = [
    { name: 'Proposal', done: isSubmitted('Proposal') },
    { name: 'Progress Report', done: isSubmitted('Progress Report') },
    { name: 'Final Report', done: isSubmitted('Final Report') },
    { name: 'Evaluation', done: evaluations.length > 0 && project.status === 'Completed' },
  ];

  const lastDone = stages.findLastIndex((stage) => stage.done);
  return stages.map((stage, index) => ({ name: stage.name, done: index <= lastDone }));
}

module.exports = { progressStages };
