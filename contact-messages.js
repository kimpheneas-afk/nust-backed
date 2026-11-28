const CONTACT_API = window.NEXUS_SERVICES.apiBaseUrl;
const CONTACT_TOKEN_KEY = 'nexusAdminToken';

let contactMessages = [];

function contactEscape(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[char]);
}

async function contactRequest(endpoint, options = {}) {
    const token = sessionStorage.getItem(CONTACT_TOKEN_KEY);

    const response = await fetch(`${CONTACT_API}${endpoint}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...options.headers
        }
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || 'Request failed.');
    }

    return result;
}

async function loadContactMessages() {
    const list = document.getElementById('contactMessagesList');

    if (!list) return;

    list.innerHTML = '<p>Loading contact messages...</p>';

    try {
        const search = document.getElementById('contactSearch')?.value.trim() || '';
        const isRead = document.getElementById('contactReadFilter')?.value || '';

        const params = new URLSearchParams();

        if (search) params.set('search', search);
        if (isRead !== '') params.set('isRead', isRead);

        const result = await contactRequest(
            `/contact?${params.toString()}`
        );

        contactMessages = result.data || [];

        renderContactMessages();
        updateContactStatistics();
    } catch (error) {
        list.innerHTML = `<p class="contact-error">${contactEscape(error.message)}</p>`;
    }
}

function updateContactStatistics() {
    const total = contactMessages.length;
    const unread = contactMessages.filter(message => !message.isRead).length;
    const read = total - unread;

    document.getElementById('contactTotal').textContent = total;
    document.getElementById('contactUnread').textContent = unread;
    document.getElementById('contactRead').textContent = read;
}

function renderContactMessages() {
    const list = document.getElementById('contactMessagesList');

    if (!contactMessages.length) {
        list.innerHTML = `
            <div class="contact-empty">
                <h3>No messages found</h3>
                <p>Messages submitted through the website will appear here.</p>
            </div>
        `;
        return;
    }

    list.innerHTML = contactMessages.map(message => `
        <article class="contact-message-card ${message.isRead ? '' : 'unread'}">
            <div class="contact-message-info">
                <div class="contact-message-heading">
                    <h3>${contactEscape(message.fullName)}</h3>
                    <span class="contact-status ${message.isRead ? 'read' : 'unread-status'}">
                        ${message.isRead ? 'Read' : 'Unread'}
                    </span>
                </div>

                <p class="contact-email">${contactEscape(message.email)}</p>

                <h4>${contactEscape(message.subject || 'No subject')}</h4>

                <p class="contact-preview">
                    ${contactEscape(message.message.substring(0, 140))}
                    ${message.message.length > 140 ? '...' : ''}
                </p>

                <small>${contactEscape(new Date(message.createdAt).toLocaleString())}</small>
            </div>

            <div class="contact-message-actions">
                <button class="contact-view-btn" data-action="view" data-id="${contactEscape(message.id)}">
                    View
                </button>

                <button class="contact-read-btn" data-action="toggle" data-id="${contactEscape(message.id)}">
                    Mark ${message.isRead ? 'Unread' : 'Read'}
                </button>

                <button class="contact-delete-btn" data-action="delete" data-id="${contactEscape(message.id)}">
                    Delete
                </button>
            </div>
        </article>
    `).join('');
}

async function viewContactMessage(id) {
    try {
        const result = await contactRequest(`/contact/${encodeURIComponent(id)}`);
        const message = result.data;

        const details = document.getElementById('contactMessageDetails');

        details.innerHTML = `
            <div class="contact-detail-header">
                <h2>${contactEscape(message.subject || 'No subject')}</h2>
                <p><strong>From:</strong> ${contactEscape(message.fullName)}</p>
                <p><strong>Email:</strong> ${contactEscape(message.email)}</p>
                <p><strong>Received:</strong> ${contactEscape(new Date(message.createdAt).toLocaleString())}</p>
            </div>

            <div class="contact-full-message">
                ${contactEscape(message.message).replace(/\n/g, '<br>')}
            </div>

            <button class="contact-close-btn" id="closeContactDetails">
                Close Message
            </button>
        `;

        document.getElementById('contactMessageModal').classList.remove('hidden');

        if (!message.isRead) {
            await contactRequest(`/contact/${encodeURIComponent(id)}/read`, {
                method: 'PATCH'
            });

            await loadContactMessages();
        }

        document.getElementById('closeContactDetails').addEventListener('click', () => {
            document.getElementById('contactMessageModal').classList.add('hidden');
        });

    } catch (error) {
        alert(error.message);
    }
}

async function toggleContactReadStatus(id) {
    const message = contactMessages.find(item => item.id === id);

    if (!message) return;

    try {
        await contactRequest(
            `/contact/${encodeURIComponent(id)}/${message.isRead ? 'unread' : 'read'}`,
            { method: 'PATCH' }
        );

        await loadContactMessages();
    } catch (error) {
        alert(error.message);
    }
}

async function deleteContactMessage(id) {
    if (!confirm('Are you sure you want to permanently delete this message?')) {
        return;
    }

    try {
        await contactRequest(`/contact/${encodeURIComponent(id)}`, {
            method: 'DELETE'
        });

        await loadContactMessages();
        alert('Contact message deleted successfully.');
    } catch (error) {
        alert(error.message);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const search = document.getElementById('contactSearch');
    const filter = document.getElementById('contactReadFilter');
    const refresh = document.getElementById('refreshContactMessages');
    const list = document.getElementById('contactMessagesList');

    let searchTimer;

    search?.addEventListener('input', () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(loadContactMessages, 350);
    });

    filter?.addEventListener('change', loadContactMessages);
    refresh?.addEventListener('click', loadContactMessages);

    list?.addEventListener('click', event => {
        const button = event.target.closest('button[data-action]');
        if (!button) return;

        const { action, id } = button.dataset;

        if (action === 'view') viewContactMessage(id);
        if (action === 'toggle') toggleContactReadStatus(id);
        if (action === 'delete') deleteContactMessage(id);
    });

    document.getElementById('contactMessageModal')?.addEventListener('click', event => {
        if (event.target.id === 'contactMessageModal') {
            event.target.classList.add('hidden');
        }
    });

});



