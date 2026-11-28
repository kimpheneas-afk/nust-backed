const ADMISSIONS_API = window.NEXUS_SERVICES.apiBaseUrl;

let admissionRecords = [];

function admissionToken() {
    return sessionStorage.getItem('nexusAdminToken');
}

async function admissionRequest(endpoint, options = {}) {
    const token = admissionToken();

    if (!token) {
        throw new Error('Your admin session has expired. Please log in again.');
    }

    const response = await fetch(`${ADMISSIONS_API}${endpoint}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            ...(options.headers || {})
        }
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || 'Admissions request failed.');
    }

    return result;
}

function escapeAdmissionHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[character]);
}

async function loadAdmissions() {
    const tbody = document.getElementById('admissionsTableBody');

    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="7">Loading enquiries...</td></tr>';

    const search = document.getElementById('admissionSearch').value.trim();
    const status = document.getElementById('admissionStatusFilter').value;

    const params = new URLSearchParams();

    if (search) params.set('search', search);
    if (status) params.set('status', status);

    try {
        const result = await admissionRequest(
            `/admissions?${params.toString()}`
        );

        admissionRecords = result.data || [];

        document.getElementById('admissionCount').textContent =
            `${admissionRecords.length} enquiries`;

        if (!admissionRecords.length) {
            tbody.innerHTML =
                '<tr><td colspan="7">No admission enquiries found.</td></tr>';
            return;
        }

        tbody.innerHTML = admissionRecords.map(enquiry => `
            <tr>
                <td><strong>${escapeAdmissionHtml(enquiry.fullName)}</strong></td>
                <td>${escapeAdmissionHtml(enquiry.email)}</td>
                <td>${escapeAdmissionHtml(enquiry.phone || 'Not provided')}</td>
                <td>${escapeAdmissionHtml(enquiry.programme || 'Not specified')}</td>
                <td>
                    <span class="admission-status status-${enquiry.status.toLowerCase()}">
                        ${enquiry.status.replace('_', ' ')}
                    </span>
                </td>
                <td>${new Date(enquiry.createdAt).toLocaleDateString()}</td>
                <td>
                    <button
                        class="secondary-btn"
                        onclick="editAdmission('${enquiry.id}')"
                    >View / Edit</button>

                    <button
                        class="danger-btn"
                        onclick="deleteAdmission('${enquiry.id}')"
                    >Delete</button>
                </td>
            </tr>
        `).join('');

    } catch (error) {
        tbody.innerHTML =
            `<tr><td colspan="7">${escapeAdmissionHtml(error.message)}</td></tr>`;
    }
}

function editAdmission(id) {
    const enquiry = admissionRecords.find(item => item.id === id);

    if (!enquiry) {
        alert('Enquiry not found.');
        return;
    }

    document.getElementById('admissionId').value = enquiry.id;
    document.getElementById('admissionFullName').value = enquiry.fullName || '';
    document.getElementById('admissionEmail').value = enquiry.email || '';
    document.getElementById('admissionPhone').value = enquiry.phone || '';
    document.getElementById('admissionProgramme').value = enquiry.programme || '';
    document.getElementById('admissionStatus').value = enquiry.status;
    document.getElementById('admissionMessage').value = enquiry.message || '';

    document.getElementById('admissionFormTitle').textContent =
        'Edit Applicant Enquiry';

    document.getElementById('admissionSaveBtn').textContent =
        'Save Changes';

    document.getElementById('admissionEditCard').scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
}

function resetAdmissionForm() {
    document.getElementById('admissionForm').reset();
    document.getElementById('admissionId').value = '';

    document.getElementById('admissionFormTitle').textContent =
        'Applicant Details';

    document.getElementById('admissionSaveBtn').textContent =
        'Update Enquiry';
}

async function deleteAdmission(id) {
    const enquiry = admissionRecords.find(item => item.id === id);

    if (!enquiry) return;

    const confirmed = confirm(
        `Are you sure you want to delete the enquiry from ${enquiry.fullName}?`
    );

    if (!confirmed) return;

    try {
        const result = await admissionRequest(`/admissions/${id}`, {
            method: 'DELETE'
        });

        alert(result.message);
        resetAdmissionForm();
        await loadAdmissions();

    } catch (error) {
        alert(error.message);
    }
}

document.addEventListener('DOMContentLoaded', () => {

    const form = document.getElementById('admissionForm');

    if (form) {
        form.addEventListener('submit', async event => {
            event.preventDefault();

            const id = document.getElementById('admissionId').value;

            if (!id) {
                alert('Select an enquiry from the table before updating.');
                return;
            }

            const payload = {
                fullName: document.getElementById('admissionFullName').value.trim(),
                email: document.getElementById('admissionEmail').value.trim(),
                phone: document.getElementById('admissionPhone').value.trim() || null,
                programme: document.getElementById('admissionProgramme').value.trim() || null,
                status: document.getElementById('admissionStatus').value,
                message: document.getElementById('admissionMessage').value.trim() || null
            };

            const button = document.getElementById('admissionSaveBtn');
            button.disabled = true;

            try {
                const result = await admissionRequest(`/admissions/${id}`, {
                    method: 'PATCH',
                    body: JSON.stringify(payload)
                });

                alert(result.message);

                resetAdmissionForm();
                await loadAdmissions();

            } catch (error) {
                alert(error.message);
            } finally {
                button.disabled = false;
            }
        });
    }

    // Admissions sidebar navigation.
    document.querySelectorAll('.nav-item[data-section="admissions"]').forEach(button => {
        button.addEventListener('click', async () => {

            const sections = [
                'dashboardSection',
                'placeholderSection',
                'departmentsSection',
                'programmesSection',
                'staffSection',
                'newsSection',
                'eventsSection',
                'researchSection',
                'admissionsSection'
            ];

            sections.forEach(sectionId => {
                const section = document.getElementById(sectionId);
                if (section) section.classList.add('hidden');
            });

            const admissionsSection =
                document.getElementById('admissionsSection');

            if (admissionsSection) {
                admissionsSection.classList.remove('hidden');
                resetAdmissionForm();
                await loadAdmissions();
            }
        });
    });

    // Search when Enter is pressed.
    const searchInput = document.getElementById('admissionSearch');

    if (searchInput) {
        searchInput.addEventListener('keydown', event => {
            if (event.key === 'Enter') {
                event.preventDefault();
                loadAdmissions();
            }
        });
    }

    // Automatically refresh when the status filter changes.
    const statusFilter = document.getElementById('admissionStatusFilter');

    if (statusFilter) {
        statusFilter.addEventListener('change', loadAdmissions);
    }
});
