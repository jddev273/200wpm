(() => {
  const container = document.querySelector('meta[name="gtm-id"]')?.content?.trim();
  if (!container) return;

  const url = new URL(window.location.href);
  const sharedTest = url.searchParams.get('test');

  // Share URLs can contain text or replay data supplied by a typist.
  if (/^#(?:ghost|duel)=/i.test(url.hash)) return;
  if (sharedTest) {
    try {
      if (JSON.parse(sharedTest)?.custom) return;
    } catch {
      return;
    }
  }

  const dataLayer = (window.dataLayer = window.dataLayer || []);
  dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });

  const script = document.createElement('script');
  script.async = true;
  script.referrerPolicy = 'strict-origin';
  script.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(container);
  document.head.append(script);
})();
