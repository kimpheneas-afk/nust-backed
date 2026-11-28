const RESEARCH_API = window.NEXUS_SERVICES.apiBaseUrl;

let researchProjects = [];
let researchDepartments = [];
let researchStaff = [];

function researchToken() {
    return sessionStorage.getItem('nexusAdminToken');
}

async function researchRequest(endpoint, options = {}) {
    const token = researchToken();

    if (!token) {
        throw new Error('Your admin session has expired. Please log in again.');
    }

    const response = await fetch(`${RESEARCH_API}${endpoint}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            ...(options.headers || {})
        }
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || 'Request failed.');
    }

    return result;
}

async function loadResearchProjects() {
    const tbody = document.getElementById('researchTableBody');

    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="6">Loading research projects...</td></tr>';

    try {
        const result = await researchRequest('/research/manage/all');
        researchProjects = result.data || [];

        if (!researchProjects.length) {
            tbody.innerHTML = '<tr><td colspan="6">No research projects have been added yet.</td></tr>';
            return;
        }

        tbody.innerHTML = researchProjects.map(project => {
            const lead = project.leadStaff
                ? `${project.leadStaff.firstName} ${project.leadStaff.lastName}`
                : 'Not assigned';

            return `
                <tr>
                    <td>
                        <strong>${escapeResearchHtml(project.title)}</strong>
                        <br>
                        <small>${escapeResearchHtml(project.slug)}</small>
                    </td>
                    <td>${escapeResearchHtml(project.researchArea || 'Not specified')}</td>
                    <td>${escapeResearchHtml(project.department?.name || 'Not assigned')}</td>
                    <td>${escapeResearchHtml(lead)}</td>
                    <td><span class="research-status status-${project.status.toLowerCase()}">${project.status}</span></td>
                    <td>
                        <button class="secondary-btn" onclick="editResearchProject('${project.id}')">Edit</button>
                        <button class="danger-btn" onclick="deleteResearchProject('${project.id}')">Delete</button>
                    </td>
                </tr>
            `;
        }).join('');

    } catch (error) {
        tbody.innerHTML = `<tr><td colspan="6">${escapeResearchHtml(error.message)}</td></tr>`;
    }
}

function escapeResearchHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[character]);
}

async function loadResearchDropdowns() {
    try {
        const [departmentResult, staffResult] = await Promise.all([
            researchRequest('/departments'),
            researchRequest('/staff')
        ]);

        researchDepartments = departmentResult.data || [];
        researchStaff = staffResult.data || [];

        const departmentSelect = document.getElementById('researchDepartment');
        const staffSelect = document.getElementById('researchLead');

        departmentSelect.innerHTML =
            '<option value="">Select Department</option>' +
            researchDepartments.map(department =>
                `<option value="${department.id}">${escapeResearchHtml(department.name)}</option>`
            ).join('');

        staffSelect.innerHTML =
            '<option value="">Select Lead Researcher</option>' +
            researchStaff.map(staff =>
                `<option value="${staff.id}">${escapeResearchHtml(staff.firstName)} ${escapeResearchHtml(staff.lastName)}</option>`
            ).join('');

    } catch (error) {
        alert('Could not load department and staff lists: ' + error.message);
    }
}

function resetResearchForm() {
    const form = document.getElementById('researchForm');
    if (!form) return;

    form.reset();
    document.getElementById('researchId').value = '';
    document.getElementById('researchFormTitle').textContent = 'Add Research Project';
    document.getElementById('researchSaveBtn').textContent = 'Save Research Project';
}

function editResearchProject(id) {
    const project = researchProjects.find(item => item.id === id);

    if (!project) {
        alert('Research project not found.');
        return;
    }

    document.getElementById('researchId').value = project.id;
    document.getElementById('researchTitle').value = project.title || '';
    document.getElementById('researchArea').value = project.researchArea || '';
    document.getElementById('researchDepartment').value = project.departmentId || '';
    document.getElementById('researchLead').value = project.leadStaffId || '';
    document.getElementById('researchStartDate').value = project.startDate ? project.startDate.slice(0, 10) : '';
    document.getElementById('researchEndDate').value = project.endDate ? project.endDate.slice(0, 10) : '';
    document.getElementById('researchImage').value = project.imageUrl || '';
    document.getElementById('researchStatus').value = project.status;
    document.getElementById('researchSummary').value = project.summary || '';
    document.getElementById('researchDescription').value = project.description || '';

    document.getElementById('researchFormTitle').textContent = 'Edit Research Project';
    document.getElementById('researchSaveBtn').textContent = 'Update Research Project';

    document.getElementById('researchForm').scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
}

async function deleteResearchProject(id) {
    const project = researchProjects.find(item => item.id === id);

    if (!project || !confirm(`Are you sure you want to delete "${project.title}"?`)) {
        return;
    }

    try {
        const result = await researchRequest(`/research/${id}`, {
            method: 'DELETE'
        });

        alert(result.message);
        await loadResearchProjects();
        resetResearchForm();

    } catch (error) {
        alert(error.message);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('researchForm');

    if (form) {
        form.addEventListener('submit', async event => {
            event.preventDefault();

            const id = document.getElementById('researchId').value;
            const startDate = document.getElementById('researchStartDate').value;
            const endDate = document.getElementById('researchEndDate').value;

            if (startDate && endDate && endDate < startDate) {
                alert('The end date cannot be earlier than the start date.');
                return;
            }

            const payload = {
                title: document.getElementById('researchTitle').value.trim(),
                researchArea: document.getElementById('researchArea').value.trim() || null,
                departmentId: document.getElementById('researchDepartment').value || null,
                leadStaffId: document.getElementById('researchLead').value || null,
                startDate: startDate || null,
                endDate: endDate || null,
                imageUrl: document.getElementById('researchImage').value.trim() || null,
                status: document.getElementById('researchStatus').value,
                summary: document.getElementById('researchSummary').value.trim() || null,
                description: document.getElementById('researchDescription').value.trim()
            };

            const saveButton = document.getElementById('researchSaveBtn');
            saveButton.disabled = true;

            try {
                const result = await researchRequest(
                    id ? `/research/${id}` : '/research',
                    {
                        method: id ? 'PATCH' : 'POST',
                        body: JSON.stringify(payload)
                    }
                );

                alert(result.message);
                resetResearchForm();
                await loadResearchProjects();

            } catch (error) {
                alert(error.message);
            } finally {
                saveButton.disabled = false;
            }
        });
    }

    document.querySelectorAll('.nav-item[data-section="research"]').forEach(button => {
        button.addEventListener('click', async () => {
            const sections = [
                'dashboardSection',
                'placeholderSection',
                'departmentsSection',
                'programmesSection',
                'staffSection',
                'newsSection',
                'eventsSection',
                'researchSection'
            ];

            sections.forEach(sectionId => {
                const section = document.getElementById(sectionId);
                if (section) section.classList.add('hidden');
            });

            const researchSection = document.getElementById('researchSection');

            if (researchSection) {
                researchSection.classList.remove('hidden');
                await loadResearchDropdowns();
                await loadResearchProjects();
            }
        });
    });
});
