const ADMIN_USERS_API = window.NEXUS_SERVICES.apiBaseUrl;

async function adminUsersRequest(endpoint, options = {}) {
    const token = sessionStorage.getItem('nexusAdminToken');

    const response = await fetch(`${ADMIN_USERS_API}${endpoint}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            ...(options.headers || {})
        }
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || 'Administrator request failed.');
    }

    return result;
}

function adminUsersEscape(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[character]);
}

async function loadAdministrators() {
    const list = document.getElementById('administratorsList');

    list.innerHTML = '<p>Loading administrators...</p>';

    try {
        const result = await adminUsersRequest('/admin/users');
        const users = result.data || [];

        if (!users.length) {
            list.innerHTML = '<p>No administrators found.</p>';
            return;
        }

        list.innerHTML = users.map(user => `
            <div class="administrator-card">
                <div class="administrator-details">
                    <h3>${adminUsersEscape(user.fullName)}</h3>
                    <p>${adminUsersEscape(user.email)}</p>
                    <span class="administrator-role">
                        ${adminUsersEscape(user.role)}
                    </span>
                    <span class="administrator-status ${
                        user.isActive ? 'active' : 'inactive'
                    }">
                        ${user.isActive ? 'Active' : 'Inactive'}
                    </span>
                </div>

                <div class="administrator-actions">
                    ${
                        user.role !== 'SUPER_ADMIN'
                        ? `
                            <select id="role-${user.id}">
                                <option value="ADMIN"
                                    ${user.role === 'ADMIN' ? 'selected' : ''}>
                                    ADMIN
                                </option>
                                <option value="EDITOR"
                                    ${user.role === 'EDITOR' ? 'selected' : ''}>
                                    EDITOR
                                </option>
                            </select>

                            <button onclick="changeAdministratorRole('${user.id}')">
                                Save Role
                            </button>

                            ${
                                user.isActive
                                ? `<button class="administrator-danger"
                                    onclick="deactivateAdministrator('${user.id}')">
                                    Deactivate
                                   </button>`
                                : `<button class="administrator-activate"
                                    onclick="activateAdministrator('${user.id}')">
                                    Activate
                                   </button>`
                            }
                        `
                        : '<strong>Protected Super Admin</strong>'
                    }
                </div>
            </div>
        `).join('');

    } catch (error) {
        list.innerHTML = `<p>${adminUsersEscape(error.message)}</p>`;
    }
}

async function createAdministrator(event) {
    event.preventDefault();

    const form = document.getElementById('createAdministratorForm');

    const data = {
        fullName: document.getElementById('newAdminName').value.trim(),
        email: document.getElementById('newAdminEmail').value.trim(),
        password: document.getElementById('newAdminPassword').value,
        role: document.getElementById('newAdminRole').value
    };

    if (data.password.length < 12) {
        alert('Password must contain at least 12 characters.');
        return;
    }

    try {
        await adminUsersRequest('/admin/manage/users', {
            method: 'POST',
            body: JSON.stringify(data)
        });

        alert('Administrator account created successfully.');

        form.reset();

        await loadAdministrators();

    } catch (error) {
        alert(error.message);
    }
}

async function changeAdministratorRole(id) {
    const role = document.getElementById(`role-${id}`).value;

    if (!confirm(`Change this administrator's role to ${role}?`)) return;

    try {
        await adminUsersRequest(`/admin/manage/users/${id}`, {
            method: 'PATCH',
            body: JSON.stringify({ role })
        });

        alert('Administrator role updated.');

        loadAdministrators();

    } catch (error) {
        alert(error.message);
    }
}

async function deactivateAdministrator(id) {
    if (!confirm('Deactivate this administrator account?')) return;

    try {
        await adminUsersRequest(`/admin/manage/users/${id}/deactivate`, {
            method: 'PATCH'
        });

        alert('Administrator deactivated.');

        loadAdministrators();

    } catch (error) {
        alert(error.message);
    }
}

async function activateAdministrator(id) {
    if (!confirm('Reactivate this administrator account?')) return;

    try {
        await adminUsersRequest(`/admin/manage/users/${id}`, {
            method: 'PATCH',
            body: JSON.stringify({ isActive: true })
        });

        alert('Administrator activated.');

        loadAdministrators();

    } catch (error) {
        alert(error.message);
    }
}

function initializeAdministratorDashboard() {
    const section = document.getElementById('administratorsSection');

    if (!section) return;

    document.getElementById('createAdministratorForm')
        .addEventListener('submit', createAdministrator);

    document.querySelectorAll('.nav-item').forEach(button => {
        button.addEventListener('click', () => {
            if (button.dataset.section !== 'administrators') return;

            const sections = [
                'dashboardSection',
                'placeholderSection',
                'departmentsSection',
                'programmesSection',
                'staffSection',
                'newsSection',
                'eventsSection',
                'researchSection',
                'admissionsSection',
                'messagesSection',
                'newsletterSection',
                'administratorsSection'
            ];

            sections.forEach(id => {
                const element = document.getElementById(id);
                if (element) element.classList.add('hidden');
            });

            section.classList.remove('hidden');

            loadAdministrators();
        });
    });
}

document.addEventListener('DOMContentLoaded', initializeAdministratorDashboard);
