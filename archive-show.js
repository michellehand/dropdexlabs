(() => {
  const control = document.querySelector('button.show-photo');
  const clip = control.querySelector('video');
  const label = control.querySelector('.field-label span');
  const icon = control.querySelector('b');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let active = false;

  function display(playing) {
    control.setAttribute('aria-pressed', String(playing));
    label.textContent = playing ? 'Pause clip' : 'Play clip';
    icon.textContent = playing ? 'Ⅱ' : '▶';
  }
  function stop() {
    active = false;
    clip.pause();
    display(false);
    if (clip.readyState) clip.currentTime = 0;
  }
  function start() {
    if (active) return;
    active = true;
    clip.muted = true;
    clip.play().catch(error => {
      if (error.name !== 'AbortError') stop();
    });
  }
  clip.addEventListener('playing', () => { if (active) display(true); });
  clip.addEventListener('error', () => {
    stop();
    control.disabled = true;
    control.querySelector('.field-label').hidden = true;
    control.setAttribute('aria-label', control.querySelector('img').alt);
  });
  control.addEventListener('pointerenter', e => {
    if (e.pointerType === 'mouse' && !reduced.matches) start();
  });
  control.addEventListener('pointerleave', e => {
    if (e.pointerType === 'mouse') stop();
  });
  control.addEventListener('click', () => active ? stop() : start());
  control.addEventListener('blur', stop);
  window.addEventListener('blur', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) stop(); }).observe(control);
})();
