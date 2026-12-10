'use strict';

const header = document.querySelector('#header');
const projects = [...document.querySelectorAll('.project')];
const myPath = document.querySelector('#my-path');
const gamesLink = document.querySelector('[data-nav="games"]');
const pathLink = document.querySelector('[data-nav="path"]');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let framePending = false;

function updateNavigation() {
  const stickyEdge = header.offsetHeight + 8;
  const overProject = projects.some(project => {
    const { top, bottom } = project.getBoundingClientRect();
    return top <= stickyEdge && bottom > stickyEdge;
  });
  const atPath = myPath.getBoundingClientRect().top < innerHeight * 0.54;
  header.classList.toggle('is-away', overProject);
  gamesLink.toggleAttribute('aria-current', !atPath);
  pathLink.toggleAttribute('aria-current', atPath);
  (atPath ? pathLink : gamesLink).setAttribute('aria-current', 'location');
  framePending = false;
}

function scheduleNavigation() {
  if (framePending) return;
  framePending = true;
  requestAnimationFrame(updateNavigation);
}

addEventListener('scroll', scheduleNavigation, { passive: true });
addEventListener('resize', scheduleNavigation);
updateNavigation();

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
  discordStatus.textContent = 'Copy username';
});

const playbackStatus = document.querySelector('#playback-status');

for (const media of document.querySelectorAll('.project-media')) {
  const video = media.querySelector('video');
  const watch = media.querySelector('.watch');
  const mediaLabel = watch.querySelector('.watch-type');
  const close = document.createElement('button');
  close.className = 'close fullscreen-close';
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', 'Exit fullscreen');
  media.append(close);
  let enlarged = false;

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
    video.pause();
    video.muted = true;
    video.controls = false;
    video.loop = true;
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
    video.muted = true;
    play();
  });
  media.addEventListener('pointerleave', () => {
    if (enlarged) return;
    video.pause();
    media.classList.remove('is-previewing');
  });
  video.addEventListener('playing', () => media.classList.add('is-previewing'));
  video.addEventListener('error', () => {
    mediaLabel.textContent = 'Video unavailable';
    media.classList.remove('is-previewing');
  });
  watch.addEventListener('click', () => {
    enlarged = true;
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
const previous = document.querySelector('[data-step="-1"]');
const next = document.querySelector('[data-step="1"]');
const artDialog = document.querySelector('#art-lightbox');
const artTitle = document.querySelector('#art-title');
const artFull = document.querySelector('#art-full');

function updateGalleryControls() {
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

for (const card of gallery.querySelectorAll('[data-art]')) {
  card.addEventListener('click', () => {
    artTitle.textContent = card.querySelector('span').firstChild.textContent.trim();
    artFull.alt = card.querySelector('img').alt;
    artFull.src = card.dataset.art;
    artDialog.showModal();
  });
}
