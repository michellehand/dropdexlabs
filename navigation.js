(() => {
  const button = document.querySelector('.site-header .menu-toggle');
  const menu = document.getElementById('main-nav');

  function setOpen(open) {
    menu.classList.toggle('open', open);
    button.setAttribute('aria-expanded', String(open));
    button.textContent = open ? 'CLOSE −' : 'MENU +';
  }

  button.addEventListener('click', () => setOpen(!menu.classList.contains('open')));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.classList.contains('open')) {
      setOpen(false);
      button.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!button.contains(event.target) && menu.classList.contains('open')) {
      setOpen(false);
    }
  });
  window.matchMedia('(max-width: 1100px)').addEventListener('change', () => setOpen(false));
})();

// Pack alerts share Shopify's newsletter list across the main site and store.
(() => {
  if (!window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) return;

  const storageKey = 'dropdex.packAlerts.nextPrompt';
  const day = 86400000;
  const bannerLink = document.querySelector('.dd-launch-banner > a');
  const host = document.createElement('div');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>
      * { box-sizing: border-box; }
      dialog {
        color: #f3f3ea;
        background: #111611;
        border: 1px solid #485446;
        border-top: 4px solid var(--signal-green, #7cff2b);
        width: min(450px, calc(100% - 32px));
        max-height: 90dvh;
        padding: 0;
        margin: auto;
        box-shadow: 0 24px 80px #0009;
        font: 16px/1.45 "DM Sans", sans-serif;
        text-align: left;
        overscroll-behavior: contain;
      }
      dialog::backdrop { background: rgb(0 5 1 / 72%); }
      form { padding: clamp(20px, 6vw, 36px); }
      button, input { font: inherit; border-radius: 0; }
      button { cursor: pointer; border: none; }
      button:focus-visible, input:focus-visible {
        outline: 3px solid #00e5ff;
        outline-offset: 3px;
      }
      .close {
        position: absolute;
        right: 7px;
        top: 6px;
        background: transparent;
        color: inherit;
        width: 44px;
        height: 44px;
        font: 28px/1 sans-serif;
      }
      .label {
        font: 500 12px "DM Mono", monospace;
        letter-spacing: .1em;
        color: #00e5ff;
      }
      h2 {
        font: 900 clamp(36px, 10vw, 56px)/.98 "Barlow Condensed", sans-serif;
        letter-spacing: -.02em;
        margin: 20px 0 14px;
      }
      h2 span { color: var(--signal-green, #7cff2b); }
      p { margin: 0 0 22px; color: #d1d8ce; }
      label { display: block; font-size: 14px; font-weight: 600; }
      input, .join { width: 100%; min-height: 50px; padding: 12px 14px; }
      input { background: #090d09; border: 1px solid #778073; color: white; margin: 7px 0 12px; }
      .join { background: var(--signal-green, #7cff2b); color: #0b100a; font-weight: 800; }
      .join:hover { background: #a2ff66; }
      small { display: block; margin-top: 14px; color: #b4bdb2; font-size: 13px; }
    </style>
    <dialog aria-labelledby="pack-title" aria-describedby="pack-description">
      <form action="https://shop.dropdexlabs.com/contact#contact_form" method="post">
        <button class="close" type="button" autofocus aria-label="Close signup">×</button>
        <div class="label">DROPDEX / PACK ALERTS</div>
        <h2 id="pack-title">DON’T MISS<br>THE <span>NEXT DROP.</span></h2>
        <p id="pack-description">Get an email when new DropDex card packs go on sale.</p>
        <input type="hidden" name="form_type" value="customer">
        <input type="hidden" name="utf8" value="✓">
        <input type="hidden" name="contact[tags]" value="newsletter,pack-alerts">
        <label for="pack-email">Email address</label>
        <input id="pack-email" type="email" name="contact[email]" autocomplete="email" required>
        <button class="join" type="submit">Join the email list →</button>
        <small>Sign up through the DropDex shop. Unsubscribe anytime.</small>
      </form>
    </dialog>`;
  document.body.append(host);
  const dialog = root.querySelector('dialog');
  const form = root.querySelector('form');

  function snooze(days) {
    try {
      localStorage.setItem(storageKey, String(Date.now() + days * day));
    } catch {
      // The manual signup link still works when storage is blocked.
    }
  }

  function openSignup(source) {
    clearTimeout(timer);
    if (dialog.open) return;
    dialog.showModal();
    snooze(7);
    window.trackDropDex?.('pack_alert_open', { link_placement: source });
  }

  const timer = setTimeout(() => {
    if (document.getElementById('dna') || document.hidden || document.activeElement !== document.body ||
        document.querySelector('dialog[open], .nav.open')) return;
    try {
      if (Number(localStorage.getItem(storageKey)) > Date.now()) return;
    } catch {
      return;
    }
    openSignup('automatic');
  }, 8000);

  // Use an in-page target so opening the form is not counted as a shop click.
  document.querySelectorAll('[data-pack-alerts]').forEach(link => {
    link.href = '#pack-alerts';
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openSignup('series_1');
    });
  });
  if (bannerLink) {
    bannerLink.href = '#pack-alerts';
    bannerLink.setAttribute('aria-haspopup', 'dialog');
    if (location.hash === '#pack-alerts') openSignup('launch_banner');
    bannerLink.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openSignup('launch_banner');
    });
  }
  root.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => form.reset());
  form.addEventListener('submit', () => {
    snooze(90);
    window.trackDropDex?.('pack_alert_submit', {});
  });
})();
