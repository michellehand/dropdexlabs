(() => {
  // Local previews and staging should never inflate production reports.
  if (!['dropdexlabs.com', 'www.dropdexlabs.com'].includes(location.hostname)) return;

  const page = new URL(location.href);
  // Set the durable preference on /analytics-privacy.html. Use ?dd_test=1
  // before the first production navigation in a fresh testing tab.
  const ownerKey = 'dd_no_analytics';
  const testKey = 'dd_test';
  const requested = page.searchParams.get(testKey);
  let testing = requested === '1';
  let optedOut = document.cookie.split(';').some(c => c.trim() === ownerKey + '=1');
  try { optedOut ||= localStorage.getItem(ownerKey) === '1'; } catch {}
  try {
    if (requested === '1') sessionStorage.setItem(testKey, '1');
    if (requested === '0') sessionStorage.removeItem(testKey);
    testing ||= sessionStorage.getItem(testKey) === '1';
  } catch {}
  if (optedOut || testing) {
    window['ga-disable-G-ZXBHQZ4CBF'] = true;
    document.documentElement.dataset.ddAnalytics = optedOut ? 'off' : 'test';
    return;
  }
  page.searchParams.delete(testKey);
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
