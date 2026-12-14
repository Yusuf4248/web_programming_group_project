// submit.js - file box, automatic version number and quick checks on the Submit Work page.
// These checks only help the student. The server checks everything again.

const form = document.getElementById('submit-form');
const projectSelect = document.getElementById('project_id');
const typeSelect = document.getElementById('submission_type');
const versionOutput = document.getElementById('version');
const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('file');
const fileBox = document.getElementById('file-chosen');
const errorBox = document.getElementById('form-error');
const nameCheck = document.getElementById('name-check');

const nextVersions = JSON.parse(form.dataset.nextVersions);

function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = message === '';
}

function getExtension(fileName) {
    return fileName.includes('.') ? fileName.split('.').pop().toLowerCase() : '';
}

// Returns an error message, or an empty text when the file looks fine.
function findFileError(file) {
    if (!['pdf', 'docx', 'pptx'].includes(getExtension(file.name))) {
        return 'Only PDF, DOCX and PPTX files are allowed.';
    }
    if (file.size > Number(form.dataset.maxMb) * 1024 * 1024) {
        return 'The file is too large. The maximum is ' + form.dataset.maxMb + ' MB.';
    }
    return '';
}

function formatSize(bytes) {
    if (bytes < 1024 * 1024) {
        return Math.max(1, Math.round(bytes / 1024)) + ' KB';
    }
    return (bytes / 1024 / 1024).toFixed(1) + ' MB';
}

// Show the next version, and check the file name, for example P05_ProgressReport_v1.pdf
function updateTypeDetails() {
    const version = nextVersions[typeSelect.value];
    versionOutput.textContent = version;

    const file = fileInput.files[0];
    const typeName = typeSelect.value === 'Presentation Slides' ? 'Slides' : typeSelect.value.replace(' ', '');
    const expectedName = form.dataset.filePrefix + '_' + typeName + '_v' + version + '.';
    nameCheck.classList.toggle('done', file !== undefined && file.name.startsWith(expectedName));
}

function showChosenFile() {
    const file = fileInput.files[0];
    showError('');

    if (file !== undefined) {
        const error = findFileError(file);
        if (error !== '') {
            showError(error);
            fileInput.value = '';            // remove the wrong file
        }
    }

    const hasFile = fileInput.files.length > 0;
    fileBox.hidden = !hasFile;
    if (hasFile) {
        document.getElementById('file-type').textContent = getExtension(file.name).toUpperCase();
        document.getElementById('file-name').textContent = file.name;
        document.getElementById('file-size').textContent = formatSize(file.size) + ' · ready to upload';
    }
    updateTypeDetails();
}

fileInput.addEventListener('change', showChosenFile);
typeSelect.addEventListener('change', updateTypeDetails);

// Each project has its own versions and files, so load the page for that project.
projectSelect.addEventListener('change', function () {
    window.location = '/submissions/new?project=' + encodeURIComponent(projectSelect.value);
});

document.getElementById('file-remove').addEventListener('click', function () {
    fileInput.value = '';
    showChosenFile();
});

// Drag and drop
['dragenter', 'dragover'].forEach(function (name) {
    dropzone.addEventListener(name, function (event) {
        event.preventDefault();
        dropzone.classList.add('dragging');
    });
});
['dragleave', 'drop'].forEach(function (name) {
    dropzone.addEventListener(name, function (event) {
        event.preventDefault();
        dropzone.classList.remove('dragging');
    });
});
dropzone.addEventListener('drop', function (event) {
    if (event.dataTransfer.files.length > 0) {
        fileInput.files = event.dataTransfer.files;
        showChosenFile();
    }
});
