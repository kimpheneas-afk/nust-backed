const DEPARTMENTS_API = `${window.NEXUS_SERVICES.apiBaseUrl}/departments`;

const departmentForm = document.getElementById('departmentForm');

function departmentToken() {
    return sessionStorage.getItem('nexusAdminToken');
}

async function departmentRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${departmentToken()}`,
            ...(options.headers || {})
        }
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || 'Request failed.');
    }

    return result;
}

function escapeDepartmentText(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[character]);
}

async function loadDepartments() {
    const loading = document.getElementById('departmentsLoading');
    const list = document.getElementById('departmentsList');

    loading.textContent = 'Loading departments...';
    list.innerHTML = '';

    try {
        const result = await departmentRequest(DEPARTMENTS_API);

        document.getElementById('departmentCount').textContent =
            `${result.count} department(s) registered`;

        loading.textContent = '';

        if (!result.departments.length) {
            list.innerHTML = '<p>No departments found. Add your first department above.</p>';
            return;
        }

        list.innerHTML = result.departments.map(department => `
            <div class="department-card">
                <div class="department-card-content">
                    <h3>${escapeDepartmentText(department.name)}</h3>
                    <p>${escapeDepartmentText(department.description || 'No description provided.')}</p>
                    <small>Slug: ${escapeDepartmentText(department.slug)}</small>

                    <div class="department-counts">
                        <span>Programmes: ${department._count.programmes}</span>
                        <span>Staff: ${department._count.staff}</span>
                        <span>Research: ${department._count.research}</span>
                        <span>Activities: ${department._count.activities}</span>
                    </div>
                </div>

                <div class="department-actions">
                    <button class="refresh-button"
                        onclick="editDepartment('${department.id}')">Edit</button>

                    <button class="department-delete-button"
                        onclick="deleteDepartment('${department.id}')">Delete</button>
                </div>
            </div>
        `).join('');

    } catch (error) {
        loading.textContent = error.message;
    }
}

departmentForm.addEventListener('submit', async event => {
    event.preventDefault();

    const id = document.getElementById('departmentId').value;

    const data = {
        name: document.getElementById('departmentName').value.trim(),
        slug: document.getElementById('departmentSlug').value.trim(),
        description: document.getElementById('departmentDescription').value.trim(),
        imageUrl: document.getElementById('departmentImage').value.trim()
    };

    if (!data.slug) delete data.slug;

    const button = document.getElementById('saveDepartmentButton');
    const message = document.getElementById('departmentFormMessage');

    button.disabled = true;
    message.textContent = 'Saving department...';

    try {
        const result = await departmentRequest(
            id ? `${DEPARTMENTS_API}/${id}` : DEPARTMENTS_API,
            {
                method: id ? 'PATCH' : 'POST',
                body: JSON.stringify(data)
            }
        );

        message.textContent = result.message;
        departmentForm.reset();
        resetDepartmentForm();

        await loadDepartments();

    } catch (error) {
        message.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

async function editDepartment(id) {
    try {
        const result = await departmentRequest(`${DEPARTMENTS_API}/${id}`);
        const department = result.department;

        document.getElementById('departmentId').value = department.id;
        document.getElementById('departmentName').value = department.name;
        document.getElementById('departmentSlug').value = department.slug;
        document.getElementById('departmentDescription').value = department.description || '';
        document.getElementById('departmentImage').value = department.imageUrl || '';

        document.getElementById('departmentFormTitle').textContent = 'Edit Department';
        document.getElementById('saveDepartmentButton').textContent = 'Update Department';
        document.getElementById('cancelDepartmentEdit').classList.remove('hidden');

        document.getElementById('departmentForm').scrollIntoView({
            behavior: 'smooth'
        });

    } catch (error) {
        alert(error.message);
    }
}

async function deleteDepartment(id) {
    if (!confirm('Are you sure you want to delete this department?')) {
        return;
    }

    try {
        const result = await departmentRequest(`${DEPARTMENTS_API}/${id}`, {
            method: 'DELETE'
        });

        alert(result.message);
        await loadDepartments();

    } catch (error) {
        alert(error.message);
    }
}

function resetDepartmentForm() {
    document.getElementById('departmentId').value = '';
    document.getElementById('departmentFormTitle').textContent = 'Add New Department';
    document.getElementById('saveDepartmentButton').textContent = 'Save Department';
    document.getElementById('cancelDepartmentEdit').classList.add('hidden');
}

document.getElementById('cancelDepartmentEdit').addEventListener('click', () => {
    departmentForm.reset();
    resetDepartmentForm();
    document.getElementById('departmentFormMessage').textContent = '';
});

document.getElementById('refreshDepartments').addEventListener('click', loadDepartments);

