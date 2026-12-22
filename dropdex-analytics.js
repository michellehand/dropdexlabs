(() => {
  // Local previews and staging should never inflate production reports.
  if (!['dropdexlabs.com', 'www.dropdexlabs.com'].includes(location.hostname)) return;

  const page = new URL(location.href);
  if (page.pathname === '/index.html') page.pathname = '/';
  const printedCard = page.pathname === '/drop.html' && page.searchParams.get('qr') === '1';
  if (printedCard && !page.searchParams.has('utm_source')) {
    page.searchParams.set('utm_source', 'printed_card');
    page.searchParams.set('utm_medium', 'qr');
  }

  window.dataLayer = window.dataLayer || [];
  function gtag() {
    window.dataLayer.push(arguments);
  }
  window.gtag = gtag;
  gtag('js', new Date());
  gtag('config', 'G-ZXBHQZ4CBF', { page_location: page.href });

  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=G-ZXBHQZ4CBF';
  document.head.append(script);

  let currentCard = {};
  window.trackDropDex = (name, details) => {
    if (name === 'card_view') {
      currentCard = details;
      if (printedCard) gtag('event', 'card_qr_visit', details);
    }
    gtag('event', name, details);
  };

  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || link.hostname !== 'shop.dropdexlabs.com') return;
    let placement = 'page';
    if (link.closest('.dd-launch-banner')) placement = 'launch_banner';
    else if (link.closest('nav')) placement = 'navigation';
    else if (link.closest('footer')) placement = 'footer';
    gtag('event', 'shop_click', { ...currentCard, link_placement: placement });
  }, true);

  // Count valid submission attempts. Formspree handles confirmation off-site.
  document.addEventListener('submit', event => {
    if (event.target.matches('.waitlist-form')) {
      gtag('event', 'waitlist_submit', currentCard);
    }
  });
})();
