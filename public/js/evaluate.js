// evaluate.js - live total and grade, and "Save draft" on the evaluation page.
// The server calculates the total and grade again before it saves them.

const form = document.getElementById('evaluation-form');
const scoreInputs = form.querySelectorAll('[data-score]');
const totalText = document.getElementById('total');
const gradeText = document.getElementById('grade');

// The scale comes from src/utils/grade.js: [[80, "A"], [75, "A-"], ...] from highest to lowest.
const gradeScale = JSON.parse(form.dataset.gradeScale);

function gradeFor(total) {
    return gradeScale.find(function (step) { return total >= step[0]; })[1];
}

// Returns the number, or null when it is empty or not allowed.
function readScore(input) {
    const isNumber = /^\d{1,2}(\.\d{1,2})?$/.test(input.value);
    return isNumber && Number(input.value) <= Number(input.max) ? Number(input.value) : null;
}

function updateTotal() {
    let total = 0;
    let complete = true;

    scoreInputs.forEach(function (input) {
        const score = readScore(input);
        const row = input.closest('.score-row');
        row.querySelector('progress').value = score ?? 0;
        row.querySelector('output').textContent = (score ?? '–') + ' / ' + input.max;

        if (score === null) {
            complete = false;
        } else {
            total += score;
        }
    });

    total = Math.round(total * 100) / 100;       // 0.1 + 0.2 must not become 0.30000000000000004
    totalText.textContent = complete ? total : '–';
    gradeText.textContent = complete ? gradeFor(total) : '–';
}

function showScoreError(input) {
    const isWrong = readScore(input) === null;
    const field = input.closest('.field');
    field.classList.toggle('has-error', isWrong);
    field.querySelector('[data-score-error]').hidden = !isWrong;
    return isWrong;
}

scoreInputs.forEach(function (input) {
    input.addEventListener('input', function () {
        updateTotal();
        // While typing, only complain about a value that is wrong, not about an empty box.
        if (input.value !== '') {
            showScoreError(input);
        }
    });
});

form.addEventListener('submit', function (event) {
    const wrongInputs = Array.from(scoreInputs).filter(showScoreError);
    if (wrongInputs.length > 0) {
        event.preventDefault();
        wrongInputs[0].focus();
    }
});

// ---------- Draft ----------
// A draft is kept only in this browser (localStorage). Students cannot see it
// and it is not in the database until the lecturer submits the evaluation.
const draftKey = form.dataset.draftKey;
const draftFields = ['evaluation_date', 'report_score', 'presentation_score', 'comments'];
const draftMessage = document.getElementById('draft-message');

function showDraftMessage(text) {
    draftMessage.textContent = text;
    draftMessage.hidden = false;
}

document.getElementById('save-draft').addEventListener('click', function () {
    const draft = {};
    draftFields.forEach(function (name) { draft[name] = form.elements[name].value; });
    localStorage.setItem(draftKey, JSON.stringify(draft));
    showDraftMessage('Draft saved in this browser only. It is not submitted yet.');
});

if (form.dataset.saved === '1') {
    localStorage.removeItem(draftKey);           // submitted, so the draft is not needed any more
} else if (form.dataset.hasErrors === '0' && localStorage.getItem(draftKey) !== null) {
    const draft = JSON.parse(localStorage.getItem(draftKey));
    draftFields.forEach(function (name) { form.elements[name].value = draft[name]; });
    showDraftMessage('Your saved draft was loaded. It is not submitted yet.');
}

updateTotal();
