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
      // Require ten visible seconds on this card page.
      let remaining = 10000, since, timer;
      const watch = () => {
        clearTimeout(timer);
        if (since != null) remaining -= performance.now() - since;
        since = null;
        if (document.hidden) return;
        since = performance.now();
        timer = setTimeout(() => {
          document.removeEventListener('visibilitychange', watch);
          if (currentCard === details && !document.hidden) gtag('event','card_view_10s',details);
        }, Math.max(0,remaining));
      };
      document.addEventListener('visibilitychange',watch);
      watch();
      if (printedCard) gtag('event', 'card_qr_visit', details);
    }
    if (name === 'archive_search' && details.search_outcome === 'no_matches') gtag('event','archive_no_results',{});
    gtag('event', name, details);
  };

  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (link?.pathname.endsWith('/artist.html')) {
      const artist = new URL(link.href).searchParams.get('artist');
      if (artist) gtag('event','artist_click',{artist_name:artist.slice(0,100)});
    }
    if (link && /(^|[.])(instagram|tiktok|facebook|threads)[.]com$/.test(link.hostname))
      gtag('event','social_click',{link_placement:link.hostname});
    if (link?.closest('.dd-listen')) gtag('event','listen_click',{...currentCard,link_placement:link.hostname});
    if (event.target.closest('.dd-guide [aria-haspopup="dialog"], .dd-collection'))
      gtag('event','card_enlarge',currentCard);
    if (event.target.closest('#view-sound'))
      gtag('event','fingerprint_toggle',{...currentCard,link_placement:event.target.closest('#view-sound').getAttribute('aria-pressed')==='true'?'fingerprint':'spectrogram'});
    if (!link || link.hostname !== 'shop.dropdexlabs.com') return;
    let placement = 'page';
    if (link.closest('.dd-launch-banner')) placement = 'launch_banner';
    else if (link.closest('nav')) placement = 'navigation';
    else if (link.closest('footer')) placement = 'footer';
    gtag('event', 'shop_click', { ...currentCard, link_placement: placement });
  }, true);

  if (['/model.html','/metrics.html','/classification.html','/frequency-lab.html'].includes(page.pathname))
    gtag('event','methodology_view',{link_placement:page.pathname});
  document.addEventListener('toggle', event => {
    if (event.target.matches?.('details[open]') && event.target.querySelector('.waitlist-form'))
      gtag('event','card_vote_open',currentCard);
  },true);

  // Count valid submission attempts. Formspree handles confirmation off-site.
  document.addEventListener('submit', event => {
    if (event.target.matches('.waitlist-form')) {
      gtag('event', 'waitlist_submit', currentCard);
    }
  });
})();
