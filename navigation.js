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

// Pack alerts are collected privately for manual Shopify import.
(() => {
  if (!window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) return;

  const storageKey = 'dropdex.packAlerts.v2.nextPrompt';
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
      <form action="https://script.google.com/macros/s/AKfycbyZGA8ZQLbtcrbgdcCmJrHxv5f_Bf2F86TTDalxszMmttFdMOUvFSHVcG3qiiYLC2V5Sw/exec" method="post">
        <button class="close" type="button" autofocus aria-label="Close signup">×</button>
        <div class="label">DROPDEX / PACK ALERTS</div>
        <h2 id="pack-title">DON’T MISS<br>THE <span>NEXT DROP.</span></h2>
        <p id="pack-description">Get an email when new DropDex card packs go on sale.</p>
        <div aria-hidden="true" style="position:absolute;left:-10000px">
          <input name="website" tabindex="-1" autocomplete="off" aria-label="Leave empty">
        </div>
        <label for="pack-email">Email address</label>
        <input id="pack-email" type="email" name="email" maxlength="254" autocomplete="email" required>
        <button class="join" type="submit">Join the email list →</button>
        <small>By joining, you agree to get DropDex pack emails. Unsubscribe anytime.</small>
        <small role="status" aria-live="polite"></small>
        <small hidden id="help" style="display:none">Still stuck? <a style="color:#7cff2b" href="mailto:archivist@dropdexlabs.com?subject=Please%20subscribe%20me%20to%20DropDex%20pack%20alerts">Request alerts by email</a></small>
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

  let placement;
  function report(name, reason) {
    try { window.trackDropDex?.(name, {link_placement:placement, ...(reason ? {failure_stage:reason} : {})}); } catch {}
  }
  let opened, pending = false, done = false;
  function openSignup(source) {
    clearTimeout(timer);
    if (dialog.open) return;
    dialog.showModal();
    opened = Date.now();
    placement = source;
    report('pack_alert_open');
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
  const email = form.elements.email;
  const join = form.querySelector('.join');
  const status = form.querySelector('[role=status]');
  const help = form.querySelector('#help');
  dialog.addEventListener('close', () => {
    if (!pending && !done) {
      report('pack_alert_dismiss');
      if (!status.textContent) snooze(1);
      form.reset();
    }
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || done) return;
    pending = true;
    report('pack_alert_attempt');
    join.disabled = email.readOnly = true;
    join.textContent = 'Saving…';
    status.textContent = '';
    help.style.display = 'none';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    try {
      const body = new URLSearchParams({
        email: email.value.trim(), consent: 'packs-v1',
        website: form.elements.website.value, elapsed: String(Date.now() - opened)
      });
      const response = await fetch(form.action, {
        method: 'POST', body, signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer'
      });
      if (!response.ok) throw Error();
      const result = await response.json();
      if (result.status === 'invalid') {
        report('pack_alert_error','invalid');
        status.textContent = 'Check your email address and try again.';
        return;
      }
      if (!['saved','existing'].includes(result.status)) throw Error(result.status === 'busy' ? 'busy' : 'response');
      done = true;
      snooze(90);
      form.reset();
      join.textContent = 'You’re on the list ✓';
      status.textContent = 'We’ll email you when new packs drop.';
      report(result.status === 'saved' ? 'pack_alert_submit' : 'pack_alert_existing');
    } catch (error) {
      report('pack_alert_error',controller.signal.aborted ? 'timeout' : error?.message === 'busy' ? 'busy' : 'unconfirmed');
      status.textContent = 'We couldn’t confirm your signup. Please try again.';
      help.hidden = false;
      help.style.display = 'block';
    } finally {
      clearTimeout(timeout);
      pending = false;
      if (!done) {
        join.disabled = email.readOnly = false;
        join.textContent = 'Join the email list →';
      }
    }
  });
})();
