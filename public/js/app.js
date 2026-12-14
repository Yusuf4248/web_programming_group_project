// app.js - small things that are used on every page after login.

// Ask before deleting: <form data-confirm="Delete this student?">
document.querySelectorAll('form[data-confirm]').forEach(function (form) {
    form.addEventListener('submit', function (event) {
        if (!window.confirm(form.dataset.confirm)) {
            event.preventDefault();
        }
    });
});

// Filters on the Project Repository page: search as soon as a list changes.
document.querySelectorAll('select[data-auto-submit]').forEach(function (select) {
    select.addEventListener('change', function () {
        select.form.submit();
    });
});
