// login.js - role tabs and the Show / Hide password button.

const loginInput = document.getElementById('login');
const loginLabel = document.getElementById('login-label');
const passwordInput = document.getElementById('password');
const toggleButton = document.getElementById('toggle-password');

// Each role signs in with a different ID, so the label changes with the tab.
document.querySelectorAll('input[name="role"]').forEach(function (tab) {
    tab.addEventListener('change', function () {
        loginLabel.textContent = tab.dataset.label;
        loginInput.placeholder = tab.dataset.example;
        loginInput.value = '';
        loginInput.focus();
    });
});

toggleButton.addEventListener('click', function () {
    const show = passwordInput.type === 'password';
    passwordInput.type = show ? 'text' : 'password';
    toggleButton.textContent = show ? 'Hide' : 'Show';
});
