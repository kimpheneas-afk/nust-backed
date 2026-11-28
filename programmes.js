const PROGRAMMES_API = `${window.NEXUS_SERVICES.apiBaseUrl}/programmes`;
const PROGRAMME_DEPARTMENTS_API = `${window.NEXUS_SERVICES.apiBaseUrl}/departments`;

function programmeToken() {
    return sessionStorage.getItem('nexusAdminToken');
}

async function programmeRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${programmeToken()}`,
            ...(options.headers || {})
        }
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || 'Request failed.');
    }

    return result;
}

function escapeProgrammeText(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[character]);
}

// Load departments into the selection dropdown.
async function loadProgrammeDepartments(selectedId = '') {
    const select = document.getElementById('programmeDepartment');

    try {
        const result = await programmeRequest(PROGRAMME_DEPARTMENTS_API);

        select.innerHTML = '<option value="">Select department</option>';

        result.departments.forEach(department => {
            const option = document.createElement('option');
            option.value = department.id;
            option.textContent = department.name;

            if (department.id === selectedId) {
                option.selected = true;
            }

            select.appendChild(option);
        });

    } catch (error) {
        select.innerHTML = '<option value="">Could not load departments</option>';
        throw error;
    }
}

// Load all programmes for administrators.
async function loadProgrammes() {
    const loading = document.getElementById('programmesLoading');
    const list = document.getElementById('programmesList');

    loading.textContent = 'Loading programmes...';
    list.innerHTML = '';

    try {
        const result = await programmeRequest(`${PROGRAMMES_API}/manage/all`);

        document.getElementById('programmeCount').textContent =
            `${result.count} programme(s) registered`;

        loading.textContent = '';

        if (!result.programmes.length) {
            list.innerHTML = '<p>No programmes registered yet.</p>';
            return;
        }

        list.innerHTML = result.programmes.map(programme => `
            <div class="department-card">
                <div class="department-card-content">
                    <h3>${escapeProgrammeText(programme.name)}</h3>

                    <p>${escapeProgrammeText(programme.description || 'No description provided.')}</p>

                    <small>
                        Code: ${escapeProgrammeText(programme.code)}
                        | Department: ${escapeProgrammeText(programme.department.name)}
                    </small>

                    <div class="department-counts">
                        <span>Award: ${escapeProgrammeText(programme.award || 'Not specified')}</span>
                        <span>Duration: ${escapeProgrammeText(programme.duration || 'Not specified')}</span>
                        <span>Mode: ${escapeProgrammeText(programme.studyMode || 'Not specified')}</span>
                        <span>Status: ${programme.isActive ? 'Active' : 'Inactive'}</span>
                    </div>
                </div>

                <div class="department-actions">
                    <button class="refresh-button"
                        onclick="editProgramme('${programme.id}')">Edit</button>

                    <button class="department-delete-button"
                        onclick="deleteProgramme('${programme.id}')">Delete</button>
                </div>
            </div>
        `).join('');

    } catch (error) {
        loading.textContent = error.message;
    }
}

// Save a new programme or update an existing one.
document.getElementById('programmeForm').addEventListener('submit', async event => {
    event.preventDefault();

    const id = document.getElementById('programmeId').value;

    const data = {
        name: document.getElementById('programmeName').value.trim(),
        code: document.getElementById('programmeCode').value.trim(),
        departmentId: document.getElementById('programmeDepartment').value,
        award: document.getElementById('programmeAward').value.trim(),
        duration: document.getElementById('programmeDuration').value.trim(),
        studyMode: document.getElementById('programmeStudyMode').value,
        description: document.getElementById('programmeDescription').value.trim(),
        isActive: document.getElementById('programmeStatus').value === 'true'
    };

    const button = document.getElementById('saveProgrammeButton');
    const message = document.getElementById('programmeFormMessage');

    button.disabled = true;
    message.textContent = 'Saving programme...';

    try {
        const result = await programmeRequest(
            id ? `${PROGRAMMES_API}/${id}` : PROGRAMMES_API,
            {
                method: id ? 'PATCH' : 'POST',
                body: JSON.stringify(data)
            }
        );

        message.textContent = result.message;

        document.getElementById('programmeForm').reset();
        resetProgrammeForm();

        await loadProgrammeDepartments();
        await loadProgrammes();

    } catch (error) {
        message.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

// Edit a programme.
async function editProgramme(id) {
    try {
        const result = await programmeRequest(`${PROGRAMMES_API}/${id}`);
        const programme = result.programme;

        document.getElementById('programmeId').value = programme.id;
        document.getElementById('programmeName').value = programme.name;
        document.getElementById('programmeCode').value = programme.code;
        document.getElementById('programmeAward').value = programme.award || '';
        document.getElementById('programmeDuration').value = programme.duration || '';
        document.getElementById('programmeStudyMode').value = programme.studyMode || '';
        document.getElementById('programmeDescription').value = programme.description || '';
        document.getElementById('programmeStatus').value = String(programme.isActive);

        await loadProgrammeDepartments(programme.departmentId);

        document.getElementById('programmeFormTitle').textContent = 'Edit Programme';
        document.getElementById('saveProgrammeButton').textContent = 'Update Programme';
        document.getElementById('cancelProgrammeEdit').classList.remove('hidden');

        document.getElementById('programmeForm').scrollIntoView({
            behavior: 'smooth'
        });

    } catch (error) {
        alert(error.message);
    }
}

// Delete a programme.
async function deleteProgramme(id) {
    if (!confirm('Are you sure you want to delete this programme?')) {
        return;
    }

    try {
        const result = await programmeRequest(`${PROGRAMMES_API}/${id}`, {
            method: 'DELETE'
        });

        alert(result.message);
        await loadProgrammes();

    } catch (error) {
        alert(error.message);
    }
}

function resetProgrammeForm() {
    document.getElementById('programmeId').value = '';
    document.getElementById('programmeFormTitle').textContent = 'Add New Programme';
    document.getElementById('saveProgrammeButton').textContent = 'Save Programme';
    document.getElementById('cancelProgrammeEdit').classList.add('hidden');
}

document.getElementById('cancelProgrammeEdit').addEventListener('click', async () => {
    document.getElementById('programmeForm').reset();
    resetProgrammeForm();
    document.getElementById('programmeFormMessage').textContent = '';
    await loadProgrammeDepartments();
});

document.getElementById('refreshProgrammes').addEventListener('click', async () => {
    await loadProgrammeDepartments();
    await loadProgrammes();
});

// Connect to existing sidebar navigation.
document.querySelectorAll('.nav-item').forEach(button => {
    button.addEventListener('click', async () => {
        const section = button.dataset.section;
        const programmesSection = document.getElementById('programmesSection');

        if (section === 'programmes') {
            document.getElementById('dashboardSection').classList.add('hidden');
            document.getElementById('placeholderSection').classList.add('hidden');
            document.getElementById('departmentsSection').classList.add('hidden');

            programmesSection.classList.remove('hidden');
            document.getElementById('pageTitle').textContent = 'Programmes Management';

            if (programmeToken()) {
                try {
                    await loadProgrammeDepartments();
                    await loadProgrammes();
                } catch (error) {
                    document.getElementById('programmesLoading').textContent = error.message;
                }
            }
        } else {
            programmesSection.classList.add('hidden');
        }
    });
});
