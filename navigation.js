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
