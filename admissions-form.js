(() => {
  const form = document.getElementById('admissions-form');
  if (!form) return;
  const select = document.getElementById('admissions-programme');
  const status = document.getElementById('admissions-status');
  const api = window.NEXUS_SERVICES.apiBaseUrl;

  fetch(`${api}/programmes`).then((response) => {
    if (!response.ok) throw new Error('Could not load the programme list.');
    return response.json();
  }).then((result) => {
    if (!Array.isArray(result.programmes)) throw new Error('The programme service returned an invalid response.');
    result.programmes.forEach((programme) => {
      const option = document.createElement('option');
      option.value = programme.name;
      option.textContent = programme.name;
      select.append(option);
    });
  }).catch(() => {
    status.textContent = 'The programme list is unavailable right now. You can still send a general enquiry.';
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    const payload = Object.fromEntries(new FormData(form).entries());
    button.disabled = true;
    status.textContent = 'Sending your enquiry…';
    try {
      const response = await fetch(`${api}/admissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) throw new Error(result.message || 'The enquiry could not be sent. Please try again.');
      form.reset();
      status.textContent = 'Thank you. Your admissions enquiry has been received.';
    } catch (error) {
      status.textContent = error.message || 'Could not connect to admissions. Please try again later.';
    } finally {
      button.disabled = false;
    }
  });
})();
