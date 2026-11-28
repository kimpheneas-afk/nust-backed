(() => {
  'use strict';

  const apiBase = (window.NEXUS_SERVICES?.apiBaseUrl || '').replace(/\/+$/, '');
  const imageFields = [
    '#settingLogoUrl', '[data-slide-field="image"]', '#departmentImage', '#activityImage',
    '#staffPhotoUrl', '#newsImageUrl', '#eventImageUrl', '#researchImage'
  ];
  const videoFields = ['[data-slide-field="video"]', '#c-url'];

  function loadImage(file) {
    if ('createImageBitmap' in window) return createImageBitmap(file);
    return new Promise((resolve, reject) => {
      const image = new Image();
      const url = URL.createObjectURL(file);
      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve({ width: image.naturalWidth, height: image.naturalHeight, close() {}, element: image });
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('This image could not be opened by the browser.'));
      };
      image.src = url;
    });
  }

  async function toWebp(file) {
    const image = await loadImage(file);
    const maxSide = 2200;
    const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d');
    context.drawImage(image.element || image, 0, 0, canvas.width, canvas.height);
    image.close();
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('This browser could not prepare the image.')), 'image/webp', 0.84);
    });
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = () => reject(new Error('Could not read the prepared image.'));
      reader.readAsDataURL(blob);
    });
  }

  async function parseResponse(response) {
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.message || `Upload failed (HTTP ${response.status}).`);
    if (!result.url) throw new Error('The server saved the upload but did not return its media URL.');
    return result;
  }

  function addUploadControl(input, kind) {
    if (input.dataset.uploadReady) return;
    input.dataset.uploadReady = 'true';
    if (!(kind === 'video' && input.type === 'url')) input.type = 'text';
    input.placeholder = input.placeholder || `Paste a ${kind} URL or choose a ${kind} below`;

    const row = document.createElement('div');
    row.className = 'image-field-row';
    const label = input.closest('label');
    if (label) {
      if (!input.id) input.id = `media-field-${Math.random().toString(36).slice(2)}`;
      label.htmlFor = input.id;
      label.after(row);
      row.append(input);
    } else {
      input.parentNode.insertBefore(row, input);
      row.append(input);
    }

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'image-upload-button';
    button.textContent = kind === 'video' ? 'Choose video' : 'Choose photo';
    row.append(button);

    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = kind === 'video' ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp';
    picker.setAttribute('aria-hidden', 'true');
    picker.tabIndex = -1;
    Object.assign(picker.style, {
      position: 'fixed', left: '-10000px', top: '0',
      width: '1px', height: '1px', opacity: '0', pointerEvents: 'none'
    });
    document.body.appendChild(picker);
    const status = document.createElement('span');
    status.className = 'image-upload-status';
    status.setAttribute('role', 'status');
    let preview;
    if (kind === 'video') {
      preview = document.createElement('video');
      preview.controls = true;
      preview.preload = 'metadata';
      preview.playsInline = true;
    } else {
      preview = document.createElement('img');
      preview.alt = 'Selected image preview';
    }
    preview.className = kind === 'video' ? 'video-upload-preview' : 'image-upload-preview';
    preview.hidden = true;
    row.after(status, preview);

    button.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      if (typeof picker.showPicker === 'function') {
        picker.showPicker();
      } else {
        picker.click();
      }
    });
    const clearButton = document.createElement('button');
    clearButton.type = 'button';
    clearButton.className = 'image-upload-clear';
    clearButton.textContent = kind === 'video' ? 'Remove video' : 'Remove photo';
    clearButton.hidden = true;
    row.append(clearButton);
    clearButton.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      input.value = '';
      preview.removeAttribute('src');
      preview.hidden = true;
      const videoPreview = row.parentElement.querySelector('.video-upload-preview');
      if (videoPreview) {
        videoPreview.pause();
        videoPreview.removeAttribute('src');
        videoPreview.load();
        videoPreview.hidden = true;
      }
      clearButton.hidden = true;
      status.textContent = 'Media removed. Save the form to publish this change.';
    });
    picker.addEventListener('change', async () => {
      const file = picker.files?.[0];
      if (!file) return;
      if (!apiBase) {
        status.textContent = 'The backend API is not configured for uploads on this site.';
        return;
      }
      if (kind === 'image' && !file.type.startsWith('image/')) {
        status.textContent = 'Choose an image file.';
        return;
      }
      if (kind === 'video' && !['video/mp4', 'video/webm'].includes(file.type)) {
        status.textContent = 'Choose an MP4 or WebM video.';
        return;
      }
      const maxFileBytes = kind === 'video' ? 100 * 1024 * 1024 : 35 * 1024 * 1024;
      if (file.size > maxFileBytes) {
        status.textContent = kind === 'video'
          ? 'That video is over 100 MB. Please choose a smaller video.'
          : 'That image is over 35 MB. Please choose a smaller photo.';
        return;
      }
      const token = sessionStorage.getItem('nexusAdminToken');
      if (!token) {
        status.textContent = 'Sign in to the admin dashboard before uploading media.';
        return;
      }

      button.disabled = true;
      status.textContent = kind === 'video' ? 'Uploading video…' : 'Preparing photo…';
      try {
        let result;
        if (kind === 'video') {
          const response = await fetch(`${apiBase}/uploads/videos`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': file.type,
              'X-File-Name': encodeURIComponent(file.name)
            },
            body: file
          });
          result = await parseResponse(response);
        } else {
          const blob = await toWebp(file);
          if (blob.size > 7 * 1024 * 1024) throw new Error('The prepared image is over 7 MB. Choose a smaller photo.');
          status.textContent = 'Uploading photo…';
          const response = await fetch(`${apiBase}/uploads/images`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ name: file.name, mimeType: blob.type, data: await blobToBase64(blob) })
          });
          result = await parseResponse(response);
        }

        const mediaUrl = new URL(result.url, `${apiBase}/`).href;
        input.value = mediaUrl;
        preview.src = mediaUrl;
        preview.hidden = false;
        clearButton.hidden = false;
        if (kind === 'video') preview.load();
        status.textContent = `${kind === 'video' ? 'Video' : 'Photo'} uploaded. Save or publish this form to use the media.`;
      } catch (error) {
        status.textContent = error instanceof TypeError
          ? `Cannot reach the local API at ${apiBase}. Start it with start-backend.ps1, then try again.`
          : error.message || `${kind === 'video' ? 'Video' : 'Photo'} upload failed.`;
      } finally {
        button.disabled = false;
        picker.value = '';
      }
    });
    input.addEventListener('input', () => {
      clearButton.hidden = !input.value.trim();
      if (!input.value.trim()) {
        preview.removeAttribute('src');
        preview.hidden = true;
      }
    });
    if (input.value.trim()) clearButton.hidden = false;
  }

  function addVideoOptionToImageField(input) {
    if (input.matches('#settingLogoUrl, [data-slide-field="image"]')) return;
    const row = input.closest('.image-field-row');
    if (!row || row.dataset.videoUploadReady) return;
    row.dataset.videoUploadReady = 'true';
    const status = row.nextElementSibling;
    const clearButton = row.querySelector('.image-upload-clear');
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'image-upload-button'; button.textContent = 'Choose video';
    row.insertBefore(button, clearButton || null);
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = 'video/mp4,video/webm';
    picker.setAttribute('aria-hidden', 'true');
    picker.tabIndex = -1;
    Object.assign(picker.style, {
      position: 'fixed', left: '-10000px', top: '0',
      width: '1px', height: '1px', opacity: '0', pointerEvents: 'none'
    });
    document.body.appendChild(picker);
    const preview = document.createElement('video');
    preview.className = 'video-upload-preview'; preview.controls = true; preview.preload = 'metadata'; preview.playsInline = true; preview.hidden = true;
    row.after(preview);
    button.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); if (typeof picker.showPicker === 'function') {
        picker.showPicker();
      } else {
        picker.click();
      } });
    picker.addEventListener('change', async () => {
      const file = picker.files?.[0];
      if (!file) return;
      if (!apiBase) { status.textContent = 'The backend API is not configured for uploads on this site.'; return; }
      const token = sessionStorage.getItem('nexusAdminToken');
      if (!token) { status.textContent = 'Sign in to the admin dashboard before uploading media.'; return; }
      if (!['video/mp4', 'video/webm'].includes(file.type)) { status.textContent = 'Choose an MP4 or WebM video.'; return; }
      if (file.size > 100 * 1024 * 1024) { status.textContent = 'That video is over 100 MB. Choose a smaller video.'; return; }
      button.disabled = true; status.textContent = 'Uploading video…';
      try {
        const response = await fetch(`${apiBase}/uploads/videos`, { method: 'POST', headers: {
          Authorization: `Bearer ${token}`, 'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name)
        }, body: file });
        const result = await parseResponse(response);
        const url = new URL(result.url, `${apiBase}/`).href;
        input.value = url;
        const imagePreview = row.parentElement.querySelector('.image-upload-preview');
        if (imagePreview) imagePreview.hidden = true;
        preview.src = url; preview.hidden = false; preview.load();
        if (clearButton) {
          clearButton.textContent = 'Remove video';
          clearButton.hidden = false;
        }
        status.textContent = 'Video uploaded. Save this item to publish it.';
      } catch (error) {
        status.textContent = error instanceof TypeError
          ? `Cannot reach the local API at ${apiBase}. Start it with start-backend.ps1, then try again.`
          : error.message || 'Video upload failed.';
      } finally { button.disabled = false; picker.value = ''; }
    });
    input.addEventListener('input', () => {
      const isVideo = /\.(mp4|webm)(?:$|[?#])/i.test(input.value.trim());
      preview.hidden = !isVideo;
      if (clearButton) clearButton.textContent = isVideo ? 'Remove video' : 'Remove photo';
      if (isVideo && preview.src !== input.value.trim()) preview.src = input.value.trim();
      if (isVideo) row.parentElement.querySelector('.image-upload-preview')?.setAttribute('hidden', '');
    });
  }

  document.querySelectorAll(imageFields.join(',')).forEach(input => addUploadControl(input, 'image'));
  document.querySelectorAll(imageFields.join(',')).forEach(addVideoOptionToImageField);
  document.querySelectorAll(videoFields.join(',')).forEach(input => addUploadControl(input, 'video'));
})();

