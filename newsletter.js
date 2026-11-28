const NEWSLETTER_API = `${window.NEXUS_SERVICES.apiBaseUrl}/newsletter`;

async function newsletterRequest(endpoint, options = {}) {
    const token = sessionStorage.getItem('nexusAdminToken');

    const response = await fetch(`${NEWSLETTER_API}${endpoint}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            ...(options.headers || {})
        }
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || 'Newsletter request failed.');
    }

    return result;
}

async function loadNewsletterStats() {
    try {
        const result = await newsletterRequest('/manage/stats');

        document.getElementById('newsletterTotal').textContent =
            result.data.total;

        document.getElementById('newsletterActive').textContent =
            result.data.active;

        document.getElementById('newsletterUnsubscribed').textContent =
            result.data.unsubscribed;
    } catch (error) {
        console.error('Newsletter statistics:', error);
    }
}

async function loadNewsletterSubscribers() {
    const list = document.getElementById('newsletterSubscribersList');
    const search = document.getElementById('newsletterSearch').value.trim();
    const status = document.getElementById('newsletterFilter').value;

    list.innerHTML = '<p>Loading subscribers...</p>';

    try {
        const params = new URLSearchParams();

        if (search) params.set('search', search);
        if (status !== '') params.set('status', status);

        const result = await newsletterRequest(
            `/manage/all?${params.toString()}`
        );

        const subscribers = result.data || [];

        if (!subscribers.length) {
            list.innerHTML = '<p>No newsletter subscribers found.</p>';
            return;
        }

        list.innerHTML = subscribers.map(subscriber => `
            <div class="newsletter-card">
                <div>
                    <h3>${escapeNewsletterHTML(subscriber.email)}</h3>
                    <p>Subscribed: ${
                        new Date(subscriber.createdAt).toLocaleDateString()
                    }</p>
                    <span class="newsletter-status ${
                        subscriber.isSubscribed ? 'active' : 'inactive'
                    }">
                        ${subscriber.isSubscribed ? 'Active' : 'Unsubscribed'}
                    </span>
                </div>

                <div class="newsletter-actions">
                    <button onclick="toggleNewsletterStatus(
                        '${subscriber.id}',
                        ${!subscriber.isSubscribed}
                    )">
                        ${subscriber.isSubscribed ? 'Deactivate' : 'Activate'}
                    </button>

                    <button class="newsletter-delete"
                        onclick="deleteNewsletterSubscriber('${subscriber.id}')">
                        Delete
                    </button>
                </div>
            </div>
        `).join('');

    } catch (error) {
        list.innerHTML = `<p>${escapeNewsletterHTML(error.message)}</p>`;
    }
}

function escapeNewsletterHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[character]);
}

async function toggleNewsletterStatus(id, isSubscribed) {
    const action = isSubscribed ? 'activate' : 'deactivate';

    if (!confirm(`Are you sure you want to ${action} this subscription?`)) {
        return;
    }

    try {
        await newsletterRequest(`/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ isSubscribed })
        });

        alert('Subscription status updated successfully.');

        await loadNewsletterSubscribers();
        await loadNewsletterStats();
    } catch (error) {
        alert(error.message);
    }
}

async function deleteNewsletterSubscriber(id) {
    if (!confirm('Permanently delete this subscriber?')) return;

    try {
        await newsletterRequest(`/${id}`, {
            method: 'DELETE'
        });

        alert('Subscriber deleted successfully.');

        await loadNewsletterSubscribers();
        await loadNewsletterStats();
    } catch (error) {
        alert(error.message);
    }
}

function initializeNewsletterDashboard() {
    const section = document.getElementById('newsletterSection');

    if (!section) return;

    document.querySelectorAll('.nav-item').forEach(button => {
        button.addEventListener('click', () => {
            if (button.dataset.section !== 'newsletter') return;

            [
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
                'newsletterSection'
            ].forEach(id => {
                const element = document.getElementById(id);
                if (element) element.classList.add('hidden');
            });

            section.classList.remove('hidden');

            loadNewsletterStats();
            loadNewsletterSubscribers();
        });
    });

    document.getElementById('newsletterSearch')
        .addEventListener('input', loadNewsletterSubscribers);

    document.getElementById('newsletterFilter')
        .addEventListener('change', loadNewsletterSubscribers);
}

document.addEventListener('DOMContentLoaded', initializeNewsletterDashboard);
