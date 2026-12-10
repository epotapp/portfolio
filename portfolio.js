'use strict';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
if (document.querySelector('#game-design')) {
  const redirectLegacyPath = () => {
    if (location.hash === '#my-path') location.replace(new URL('my-path/', location.href));
  };
  addEventListener('hashchange', redirectLegacyPath);
  redirectLegacyPath();
}

for (const opener of document.querySelectorAll('[data-dialog]')) {
  opener.addEventListener('click', () => document.getElementById(opener.dataset.dialog).showModal());
}

for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
}

const discordStatus = document.querySelector('#discord-status');
const discordButton = document.querySelector('#discord-copy');
discordButton.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText('tomich_row');
    discordStatus.textContent = 'Copied';
  } catch {
    const selection = getSelection();
    const range = document.createRange();
    range.selectNodeContents(discordButton.querySelector('span'));
    selection.removeAllRanges();
    selection.addRange(range);
    discordStatus.textContent = 'Username selected · Copy to save';
  }
});
document.querySelector('#contact').addEventListener('close', () => {
  discordStatus.textContent = '';
});

const playbackStatus = document.querySelector('#playback-status');

function createTuningEffect(media, poster) {
  const canvas = document.createElement('canvas');
  canvas.className = 'tv-noise';
  canvas.width = 384;
  canvas.height = 216;
  canvas.setAttribute('aria-hidden', 'true');
  media.querySelector('video').after(canvas);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const { width, height } = canvas;
  let pendingFrame = 0;
  let contour;

  function reset() {
    cancelAnimationFrame(pendingFrame);
    canvas.style.opacity = '0';
  }

  function start() {
    reset();
    if (!context || !poster.naturalWidth || reducedMotion.matches) return;
    if (!contour) {
      context.drawImage(poster, 0, 0, width, height);
      const pixels = context.getImageData(0, 0, width, height).data;
      contour = new Uint8Array(width * height);
      for (let i = 0; i < contour.length; i++) contour[i] = pixels[i * 4];
    }

    const clock = performance.now();
    const frame = context.createImageData(width, height);
    const data = frame.data;
    const duration = 690;
    let lastPaint = -35;

    function draw(now) {
      const elapsed = now - clock;
      const progress = Math.min(elapsed / duration, 1);
      if (progress === 1) {
        reset();
        return;
      }
      if (elapsed - lastPaint >= 29) {
        lastPaint = elapsed;
        const interference = Math.sin(Math.PI * progress) ** 0.78;
        const scan = Math.floor(progress * height * 1.7) % height;
        for (let y = 0; y < height; y++) {
          const row = y * width;
          const distance = Math.abs(y - scan);
          const tear = distance < 5 ? 2.7 : 1;
          const shift = Math.round((Math.random() - 0.5) * 14 * interference * tear);
          const shadow = y % 3 === 2 ? 0.74 : 1;
          for (let x = 0; x < width; x++) {
            const sample = Math.max(2, Math.min(width - 3, x + shift));
            const ink = contour[row + sample];
            const halo = Math.max(ink, contour[row + sample - 2], contour[row + sample + 2], contour[row + x]);
            const grain = Math.random();
            const dropout = 1 - interference * Math.random() * 0.94;
            const snow = grain ** 5 * interference * (29 + halo * 1.48);
            const sweep = distance < 3 ? 17 * interference : 0;
            const value = Math.min(255, (ink * dropout + snow + sweep) * shadow);
            const index = (row + x) * 4;
            data[index] = data[index + 1] = data[index + 2] = value;
            data[index + 3] = 255;
          }
        }
        context.putImageData(frame, 0, 0);
      }
      const fade = Math.max(0, (progress - 0.16) / 0.84);
      canvas.style.opacity = String(1 - fade * fade * (3 - 2 * fade));
      pendingFrame = requestAnimationFrame(draw);
    }

    canvas.style.opacity = '1';
    context.drawImage(poster, 0, 0, width, height);
    pendingFrame = requestAnimationFrame(draw);
  }

  return { start, reset };
}

for (const media of document.querySelectorAll('.project-media')) {
  const video = media.querySelector('video');
  const watch = media.querySelector('.watch');
  const tuning = createTuningEffect(media, media.querySelector('img'));
  const close = document.createElement('button');
  close.className = 'close fullscreen-close';
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', 'Exit fullscreen');
  media.append(close);
  let enlarged = false;
  let previewing = false;

  function play() {
    if (!video.hasAttribute('src')) video.src = video.dataset.src;
    video.play().catch(error => {
      if (error.name === 'AbortError') return;
      playbackStatus.textContent = 'Playback is unavailable. Please try again.';
      if (enlarged) closePlayer();
    });
  }

  function resetPlayer() {
    if (!enlarged) return;
    enlarged = false;
    previewing = false;
    video.pause();
    video.muted = true;
    video.controls = false;
    video.loop = true;
    tuning.reset();
    media.classList.remove('is-enlarged', 'is-fallback', 'is-previewing');
    watch.focus({ preventScroll: true });
  }

  function closePlayer() {
    if (document.fullscreenElement === media) {
      document.exitFullscreen().catch(resetPlayer);
    } else {
      resetPlayer();
    }
  }

  function enlargeInPage() {
    if (!enlarged) return;
    media.classList.add('is-fallback');
    close.focus({ preventScroll: true });
  }

  media.addEventListener('pointerenter', event => {
    if (enlarged || event.pointerType === 'touch' || reducedMotion.matches) return;
    previewing = true;
    video.muted = true;
    play();
  });
  media.addEventListener('pointerleave', () => {
    if (enlarged) return;
    previewing = false;
    video.pause();
    tuning.reset();
    media.classList.remove('is-previewing');
  });
  video.addEventListener('playing', () => {
    if (!previewing || enlarged || media.classList.contains('is-previewing')) return;
    tuning.start();
    media.classList.add('is-previewing');
  });
  video.addEventListener('error', () => {
    watch.title = 'Video unavailable';
    tuning.reset();
    media.classList.remove('is-previewing');
  });
  watch.addEventListener('click', () => {
    enlarged = true;
    tuning.reset();
    media.classList.add('is-enlarged');
    video.controls = true;
    video.loop = false;
    video.muted = false;
    play();

    // Keep the same video element, including its current playback position.
    if (media.requestFullscreen) {
      media.requestFullscreen().then(() => close.focus({ preventScroll: true }), enlargeInPage);
    } else if (video.webkitSupportsFullscreen && video.webkitEnterFullscreen) {
      try {
        video.webkitEnterFullscreen();
      } catch {
        enlargeInPage();
      }
    } else {
      enlargeInPage();
    }
  });
  close.addEventListener('click', closePlayer);
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) resetPlayer();
  });
  video.addEventListener('webkitendfullscreen', resetPlayer);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && media.classList.contains('is-fallback')) closePlayer();
  });
}

const gallery = document.querySelector('.gallery-viewport');
if (gallery) setupGallery(gallery);

function setupGallery(gallery) {
  const controls = document.querySelector('.gallery-controls');
  const previous = controls.querySelector('[data-step="-1"]');
  const next = controls.querySelector('[data-step="1"]');
  const artDialog = document.querySelector('#art-lightbox');
  const artTitle = document.querySelector('#art-title');
  const artFull = document.querySelector('#art-full');

  function updateGalleryControls() {
    controls.hidden = gallery.scrollWidth <= gallery.clientWidth + 2;
    previous.disabled = gallery.scrollLeft <= 2;
    next.disabled = gallery.scrollLeft + gallery.clientWidth >= gallery.scrollWidth - 2;
  }

  for (const button of [previous, next]) {
    button.addEventListener('click', () => {
      const [first, second] = gallery.children;
      const distance = second.offsetLeft - first.offsetLeft;
      gallery.scrollBy({ left: distance * Number(button.dataset.step), behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    });
  }
  gallery.addEventListener('scroll', updateGalleryControls, { passive: true });
  addEventListener('resize', updateGalleryControls);
  updateGalleryControls();

  for (const card of gallery.querySelectorAll('.art-card')) {
    card.addEventListener('click', () => {
      const artwork = card.querySelector('img');
      artTitle.textContent = card.getAttribute('aria-label');
      artFull.alt = artwork.alt;
      artFull.src = artwork.src;
      artDialog.showModal();
    });
  }
}
