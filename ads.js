// Google AdSense, loaded only once the page itself has finished loading and the browser is free,
// so the ad files never slow down the first view of the site.
const start = () => {
  if (document.querySelector('script[src*="adsbygoogle.js"]')) return;
  const s = document.createElement('script');
  s.async = true;
  s.crossOrigin = 'anonymous';
  s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2299790864126914';
  document.head.append(s);
};
const later = () => (window.requestIdleCallback ? requestIdleCallback(start, { timeout: 3000 }) : setTimeout(start, 1500));
if (document.readyState === 'complete') later(); else window.addEventListener('load', later, { once: true });
