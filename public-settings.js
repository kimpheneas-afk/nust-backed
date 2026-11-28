(() => {
  'use strict';

  const apiBase = window.NEXUS_SERVICES?.apiBaseUrl;

  function applyHeroSlides(slides) {
    document.querySelectorAll('.hero-slide[data-slide]').forEach((slideElement, index) => {
      const slide = slides[index];
      if (!slide) return;

      const image = slideElement.querySelector(':scope > img');
      if (image && slide.image) {
        image.src = slide.image;
        image.alt = slide.headline || image.alt;
      }
      const fit = ['cover', 'contain'].includes(slide.mediaFit) ? slide.mediaFit : 'cover';
      const position = /^\d{1,3}%\s+\d{1,3}%$/.test(slide.mediaPosition || '') ? slide.mediaPosition : '50% 50%';
      [image, slideElement.querySelector(':scope > video')].filter(Boolean).forEach(media => {
        media.style.objectFit = fit;
        media.style.objectPosition = position;
      });
      const shade = slideElement.querySelector('.hero-shade');
      if (shade) {
        const alpha = Math.min(0.9, Math.max(0, Number(slide.overlay ?? 0.68)));
        shade.style.background = `linear-gradient(90deg, rgba(3,31,22,${alpha}), rgba(4,39,28,${alpha * .72}) 49%, rgba(5,45,31,${alpha * .18})), linear-gradient(0deg, rgba(0,0,0,${alpha * .4}), transparent 48%)`;
      }
      const content = slideElement.querySelector('.hero-content');
      if (content && ['left', 'center', 'right'].includes(slide.contentAlign)) {
        content.style.alignItems = slide.contentAlign === 'left' ? 'flex-start' : slide.contentAlign === 'right' ? 'flex-end' : 'center';
        content.style.textAlign = slide.contentAlign;
        content.querySelectorAll('.hero-actions').forEach(actions => { actions.style.justifyContent = slide.contentAlign === 'left' ? 'flex-start' : slide.contentAlign === 'right' ? 'flex-end' : 'center'; });
      }

      let video = slideElement.querySelector(':scope > video');
      if (slide.video) {
        if (!video) {
          video = document.createElement('video');
          video.className = 'hero-background-video';
          video.autoplay = true;
          video.muted = true;
          video.loop = true;
          video.playsInline = true;
          video.preload = 'metadata';
          video.setAttribute('aria-hidden', 'true');
          image?.after(video);
          video.addEventListener('error', () => {
            video.hidden = true;
            if (image) image.hidden = false;
          });
        }
        if (video.src !== slide.video) {
          video.src = slide.video;
          video.load();
        }
        video.hidden = false;
        video.style.objectFit = fit;
        video.style.objectPosition = position;
        if (image) {
          image.hidden = true;
          image.removeAttribute('data-fallback');
        }
      } else {
        if (video) video.remove();
        if (image) image.hidden = false;
      }

      const kicker = slideElement.querySelector('.hero-kicker');
      const heading = slideElement.querySelector('.hero-content h1, .hero-content h2');
      const summary = slideElement.querySelector('.hero-content > p:not(.hero-kicker)');
      const actions = slideElement.querySelectorAll('.hero-actions a');
      if (kicker && slide.eyebrow) kicker.textContent = slide.eyebrow;
      if (heading && slide.headline) heading.textContent = slide.headline;
      if (summary && slide.summary) summary.textContent = slide.summary;
      if (actions[0]) {
        if (slide.primaryLabel) actions[0].textContent = slide.primaryLabel;
        if (slide.primaryUrl) actions[0].href = slide.primaryUrl;
      }
      if (actions[1]) {
        if (slide.secondaryLabel) actions[1].textContent = slide.secondaryLabel;
        if (slide.secondaryUrl) actions[1].href = slide.secondaryUrl;
      }
    });
  }

  async function loadSettings() {
    if (!apiBase) return;
    try {
      const response = await fetch(`${apiBase}/site-settings`);
      if (!response.ok) throw new Error(`Site settings returned HTTP ${response.status}.`);
      const result = await response.json();
      const settings = result.settings || {};
      if (Array.isArray(settings.heroSlides)) applyHeroSlides(settings.heroSlides);
      if (settings.logoUrl) {
        document.querySelectorAll('.brand-logo').forEach(image => {
          image.src = settings.logoUrl;
          image.removeAttribute('data-fallback');
        });
      }
      if (settings.brandName) {
        document.querySelectorAll('.brand-copy strong, .utility-brand').forEach(node => {
          node.textContent = settings.brandName;
        });
      }
      if (settings.tagline) {
        document.querySelectorAll('.footer-brand-block > p, .announcement-track span:not([aria-hidden="true"])').forEach(node => {
          node.textContent = settings.tagline;
        });
      }
      const socialMap = { Facebook: settings.social?.facebook, Instagram: settings.social?.instagram, YouTube: settings.social?.youtube, X: settings.social?.x, LinkedIn: settings.social?.linkedin, Telegram: settings.social?.telegram };
      document.querySelectorAll('.social-links').forEach(container => {
        container.querySelectorAll('a[aria-label]').forEach(link => {
          const url = socialMap[link.getAttribute('aria-label')];
          link.hidden = !url;
          if (url) link.href = url;
        });
        container.querySelectorAll('[data-custom-social="true"]').forEach(link => link.remove());
        (settings.customSocial || []).forEach(item => {
          if (!item.label || !item.url) return;
          const link = document.createElement('a');
          link.href = item.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = item.label.slice(0, 2).toUpperCase();
          link.setAttribute('aria-label', item.label); link.className = 'social-link-text'; link.dataset.customSocial = 'true';
          container.append(link);
        });
      });
    } catch (error) {
      console.warn('Could not load published homepage settings.', error);
    }
  }

  window.NEXUS_SETTINGS_READY = loadSettings();
})();
