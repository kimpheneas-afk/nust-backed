(() => {
    const apiBase = window.NEXUS_SERVICES.apiBaseUrl;
    const form = document.getElementById('activityForm');
    const list = document.getElementById('activitiesList');
    const status = document.getElementById('activityFormMessage');
    const token = () => sessionStorage.getItem('nexusAdminToken');
    let activities = [];

    const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
    })[character]);

    async function request(path, options = {}) {
        const response = await fetch(`${apiBase}${path}`, {
            ...options,
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}`, ...(options.headers || {}) }
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Activity request failed.');
        return result;
    }

    async function loadActivityDepartments() {
        const select = document.getElementById('activityDepartment');
        const selected = select.value;
        const response = await fetch(`${apiBase}/departments`);
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Could not load departments.');
        select.replaceChildren(new Option('University-wide', ''));
        result.departments.forEach(department => select.add(new Option(department.name, department.id)));
        select.value = selected;
    }

    async function loadActivities() {
        const loading = document.getElementById('activitiesLoading');
        loading.textContent = 'Loading activities…';
        list.replaceChildren();
        try {
            const result = await request('/activities');
            activities = result.data || [];
            document.getElementById('activityCount').textContent = `${activities.length} campus activities`;
            loading.textContent = '';
            if (!activities.length) {
                loading.textContent = 'No activities yet. Add the first campus life item above.';
                return;
            }
            list.innerHTML = activities.map(activity => `
                <article class="department-card" data-activity-id="${escapeHtml(activity.id)}">
                    <div class="department-card-content">
                        <h3>${escapeHtml(activity.name)}</h3>
                        <p>${escapeHtml(activity.description)}</p>
                        <small>${escapeHtml(activity.category || 'Campus life')} · ${escapeHtml(activity.department?.name || 'University-wide')}</small>
                        <div class="department-card-actions">
                            <button type="button" data-activity-action="edit">Edit</button>
                            <button type="button" data-activity-action="delete">Delete</button>
                        </div>
                    </div>
                </article>`).join('');
        } catch (error) {
            loading.textContent = error.message;
        }
    }

    function resetActivityForm() {
        form.reset();
        document.getElementById('activityId').value = '';
        document.getElementById('activityFormTitle').textContent = 'Add campus activity';
        document.getElementById('saveActivityButton').textContent = 'Save activity';
        status.textContent = '';
    }

    form.addEventListener('submit', async event => {
        event.preventDefault();
        const id = document.getElementById('activityId').value;
        const body = {
            name: document.getElementById('activityName').value.trim(),
            slug: document.getElementById('activitySlug').value.trim(),
            category: document.getElementById('activityCategory').value.trim(),
            imageUrl: document.getElementById('activityImage').value.trim(),
            departmentId: document.getElementById('activityDepartment').value,
            description: document.getElementById('activityDescription').value.trim()
        };
        try {
            const saved = await request(id ? `/activities/${encodeURIComponent(id)}` : '/activities', {
                method: id ? 'PATCH' : 'POST', body: JSON.stringify(body)
            });
            status.textContent = saved.message || 'Activity saved.';
            resetActivityForm();
            await loadActivities();
        } catch (error) {
            status.textContent = error.message;
        }
    });

    list.addEventListener('click', async event => {
        const button = event.target.closest('[data-activity-action]');
        const card = button?.closest('[data-activity-id]');
        if (!button || !card) return;
        const activity = activities.find(item => item.id === card.dataset.activityId);
        if (!activity) return;
        if (button.dataset.activityAction === 'edit') {
            document.getElementById('activityId').value = activity.id;
            document.getElementById('activityName').value = activity.name;
            document.getElementById('activitySlug').value = activity.slug;
            document.getElementById('activityCategory').value = activity.category || '';
            document.getElementById('activityImage').value = activity.imageUrl || '';
            document.getElementById('activityDepartment').value = activity.departmentId || '';
            document.getElementById('activityDescription').value = activity.description;
            document.getElementById('activityFormTitle').textContent = 'Edit campus activity';
            document.getElementById('saveActivityButton').textContent = 'Update activity';
            form.scrollIntoView({ behavior: 'smooth', block: 'start' });
            return;
        }
        if (!window.confirm(`Delete “${activity.name}”? This also removes it from the campus life section.`)) return;
        try {
            await request(`/activities/${encodeURIComponent(activity.id)}`, { method: 'DELETE' });
            resetActivityForm();
            await loadActivities();
        } catch (error) {
            status.textContent = error.message;
        }
    });

    document.getElementById('refreshActivities').addEventListener('click', loadActivities);
    document.getElementById('cancelActivityEdit').addEventListener('click', resetActivityForm);
    window.loadActivities = async () => {
        await loadActivityDepartments();
        await loadActivities();
    };
})();
