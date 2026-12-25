/* durgeshchavda.com booking attribution (20 Nov 2026).
   1. Remembers where the visitor came from (search engine, AI assistant, social, direct) and the first page they landed on.
   2. When a Topmate, WhatsApp or Calendly link is clicked, adds utm_ tags to it so the booking shows its source and page.
   3. Loads Microsoft Clarity when CLARITY_ID is set, and sends Clarity a custom event and tags for every booking click.
   No personal data is collected by this script. */
(function () {
  var CLARITY_ID = 'zg8dmwp3jq'; // set to the Clarity project ID (e.g. 'abcd1234ef') to switch Clarity on

  function store(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  function load(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function slug(p) { p = (p || '/').replace(/^\/+|\/+$/g, ''); return p ? p.replace(/\//g, '_').slice(0, 90) : 'home'; }

  function sourceOf(ref, qs) {
    var u = qs.get('utm_source');
    if (u) return u.toLowerCase().slice(0, 40);
    if (!ref) return 'direct';
    var h = '';
    try { h = new URL(ref).hostname.replace(/^www\./, ''); } catch (e) { return 'unknown'; }
    if (h === location.hostname.replace(/^www\./, '')) return null; // internal navigation
    var map = [
      [/(^|\.)google\./, 'google'], [/bing\.com$/, 'bing'], [/duckduckgo/, 'duckduckgo'], [/yahoo\./, 'yahoo'], [/yandex/, 'yandex'], [/ecosia/, 'ecosia'],
      [/chatgpt\.com$|openai\.com$/, 'chatgpt'], [/perplexity\.ai$/, 'perplexity'], [/gemini\.google\.com$/, 'gemini'], [/claude\.ai$/, 'claude'], [/copilot\.microsoft\.com$/, 'copilot'], [/grok\.com$|x\.ai$/, 'grok'], [/deepseek\.com$/, 'deepseek'], [/(^|\.)meta\.ai$/, 'meta_ai'], [/mistral\.ai$/, 'mistral'], [/(^|\.)you\.com$/, 'you'], [/phind\.com$/, 'phind'], [/search\.brave\.com$/, 'brave'],
      [/linkedin\.com$|lnkd\.in$/, 'linkedin'], [/facebook\.com$|fb\.com$/, 'facebook'], [/instagram\.com$/, 'instagram'], [/(^|\.)x\.com$|t\.co$|twitter\.com$/, 'x'], [/whatsapp/, 'whatsapp'], [/youtube\.com$/, 'youtube'], [/topmate\.io$/, 'topmate']
    ];
    for (var i = 0; i < map.length; i++) { if (map[i][0].test(h)) return map[i][1]; }
    return h.slice(0, 40);
  }

  var qs = new URLSearchParams(location.search);
  var src = sourceOf(document.referrer, qs);
  if (src && !load('dc_src')) { store('dc_src', src); store('dc_land', slug(location.pathname)); }
  if (!load('dc_src')) { store('dc_src', 'direct'); store('dc_land', slug(location.pathname)); }
  var SRC = load('dc_src') || 'direct', LAND = load('dc_land') || slug(location.pathname), PAGE = slug(location.pathname);

  // Microsoft Clarity
  if (CLARITY_ID) {
    (function (c, l, a, r, i, t, y) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
      y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
    })(window, document, 'clarity', 'script', CLARITY_ID);
    window.clarity('set', 'source', SRC);
    window.clarity('set', 'landing_page', LAND);
    if (/^(chatgpt|perplexity|gemini|claude|copilot|grok|deepseek|meta_ai|mistral|you|phind)/.test(SRC)) window.clarity('set', 'ai_visit', SRC);
    // 5 Dec 2026: 86 sessions on /india-company-check/ in 3 days were 100% new, Chrome, no referrer, 14 sec, yet opened the widget: automated.
    // Tag automation, and tag 'interacted' on the first real pointer/touch/key/wheel input, so Clarity segments can show humans only.
    try { if (navigator.webdriver || /HeadlessChrome|Lighthouse|PTST|bot|crawl|spider|preview/i.test(navigator.userAgent)) window.clarity('set', 'automation', '1'); } catch (e) {}
    (function () { var done = false; function hit() { if (done) return; done = true; try { window.clarity('set', 'interacted', '1'); } catch (e) {} ['pointermove', 'touchstart', 'keydown', 'wheel'].forEach(function (t) { window.removeEventListener(t, hit, true); }); }
      ['pointermove', 'touchstart', 'keydown', 'wheel'].forEach(function (t) { window.addEventListener(t, hit, { capture: true, passive: true }); }); })();
  }

  function kind(href) {
    if (/topmate\.io/i.test(href)) return 'topmate';
    if (/chat\.whatsapp\.com/i.test(href)) return 'community'; // 5 Dec 2026: NRI Desk WhatsApp community joins
    if (/wa\.me|api\.whatsapp\.com|whatsapp\.com\/send/i.test(href)) return 'whatsapp';
    if (/calendly\.com/i.test(href)) return 'calendly';
    if (/^mailto:/i.test(href)) return 'email';
    return null;
  }

  function tag(a) {
    var href = a.getAttribute('href') || '', k = kind(href);
    if (!k) return null;
    if (k === 'topmate' || k === 'calendly') {
      try {
        var u = new URL(href, location.href);
        u.searchParams.set('utm_source', SRC);
        u.searchParams.set('utm_medium', 'durgeshchavda.com');
        u.searchParams.set('utm_campaign', LAND);
        u.searchParams.set('utm_content', PAGE);
        a.setAttribute('href', u.toString());
      } catch (e) {}
    }
    return k;
  }

  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a) return;
    var k = tag(a);
    if (!k) return;
    if (window.clarity) {
      window.clarity('set', 'cta_page', PAGE);
      window.clarity('set', 'cta_type', k);
      window.clarity('event', k + '_click');
      if (k === 'topmate') window.clarity('upgrade', 'booking_click');
    }
  }, true);

  // 6 Dec 2026: send every data-td click to Clarity (product boxes, deadline boxes, hero jump, nudges were not measured unless they led to Topmate)
  document.addEventListener('click', function (ev) {
    var el = ev.target && ev.target.closest ? ev.target.closest('[data-td]') : null;
    if (!el || !window.clarity) return;
    var td = String(el.getAttribute('data-td') || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 40);
    if (!td) return;
    window.clarity('set', 'td_last', td);
    window.clarity('event', 'td_click');
    window.clarity('event', 'td_' + td.replace(/-/g, '_'));
  }, true);

  // Copy buttons: <button data-copy="#id"> copies that block's text and adds the source line (20 Nov 2026: Clarity showed readers clicking on template text to copy it)
  document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('[data-copy]') : null;
    if (!b) return;
    var el = document.querySelector(b.getAttribute('data-copy'));
    if (!el) return;
    var txt = (el.innerText || el.textContent || '').trim() + '\n\nSource: CA Durgesh Chavda, ' + location.origin + location.pathname;
    function done() { var o = b.getAttribute('data-label') || b.textContent; b.setAttribute('data-label', o); b.textContent = 'Copied'; setTimeout(function () { b.textContent = o; }, 2000); }
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(done, function () {}); }
    else { var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) {} document.body.removeChild(ta); }
    if (window.clarity) { window.clarity('set', 'cta_page', PAGE); window.clarity('event', 'copy_block'); }
  });

  // Enquiry forms (form[data-enq]): record attempts and successful sends in Clarity (21 Nov 2026: ask-a-question form added to insight pages)
  function ev2(name, type) { if (window.clarity) { window.clarity('set', 'cta_page', PAGE); window.clarity('set', 'cta_type', type); window.clarity('event', name); } }
  document.addEventListener('submit', function (ev) {
    var f = ev.target;
    if (!f || !f.matches || !f.matches('form[data-enq]')) return;
    ev2('enquiry_try', 'enquiry');
    var n = 0, t = setInterval(function () {
      var ok = f.querySelector('.enq-ok');
      if (ok && !ok.hidden) { clearInterval(t); ev2('enquiry_sent', 'enquiry'); if (window.clarity) window.clarity('upgrade', 'enquiry_sent'); }
      else if (++n > 30) clearInterval(t);
    }, 500);
  }, true);
  document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('form[data-enq] [data-wa]') : null;
    if (b) ev2('whatsapp_click', 'enquiry_whatsapp');
  }, true);

  // Tag links already on the page too, so copied or middle-clicked links carry the source
  function tagAll() { var as = document.querySelectorAll('a[href*="topmate.io"],a[href*="calendly.com"]'); for (var i = 0; i < as.length; i++) tag(as[i]); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tagAll); else tagAll();
})();

/* 10 Dec 2026: deadline countdown box under the page intro on FAST-DS, belated ITR and APR/ODI pages.
   Days are counted to the end of 31 December 2026 in India time; the box disappears once the date passes. */
(function () {
  var p = location.pathname.toLowerCase();
  var T = null, BOOK = 'https://topmate.io/cadurgesh_chavda/741484';
  var ttl = (document.title || '').toLowerCase();
  if (/fast-ds|foreign-asset|schedule-fa|black-money|rsu|espp/.test(p) || /fast-ds|schedule fa/.test(ttl)) T = {
    k: 'fastds', head: 'FAST-DS closes on 31 December 2026',
    body: 'After that date the scheme is gone and undisclosed foreign assets fall back under the Black Money Act. A 20-min call tells you whether you need it, which category applies and what it will cost.',
    cta: 'Book a 20-min FAST-DS call', alt: ['Or check it yourself: FAST-DS Self-Check Kit', 'https://topmate.io/cadurgesh_chavda/2442166'] };
  else if (/belated|itr-|-itr|income-tax-return|tax-refund|nri-tax|nri-income-tax|tds-refund/.test(p)) T = {
    k: 'belated', head: 'Belated ITR for FY 2025-26: last date 31 December 2026',
    body: 'Missed the July deadline? A belated return, with your refund claim, can be filed only until 31 December 2026. Book a 20-min call and we will tell you what to file.',
    cta: 'Book a 20-min call', alt: ['Ask on WhatsApp', 'https://wa.me/917801887130?text=' + encodeURIComponent('Hi Durgesh, I need to file my belated ITR before 31 December.')] };
  else if (/apr-|-apr|annual-performance-report|odi|form-fc|overseas-subsidiary|us-llc|wholly-owned-subsidiary-abroad/.test(p)) T = {
    k: 'apr', head: 'Annual Performance Report (APR) due 31 December 2026',
    body: 'Indian residents with an overseas company or LLC must file the APR through their bank by 31 December each year. A late filing needs a late submission fee, and no further overseas investment is allowed until it is filed.',
    cta: 'Book a 20-min call', alt: ['Ask on WhatsApp', 'https://wa.me/917801887130?text=' + encodeURIComponent('Hi Durgesh, I need help with the APR for my overseas company before 31 December.')] };
  if (!T) return;
  var end = Date.UTC(2026, 11, 31, 18, 30); // 1 Jan 2027 00:00 IST
  var days = Math.ceil((end - Date.now()) / 86400000);
  if (days < 1) return;
  function run() {
    var host = document.querySelector('.phero .hero-ctas') || document.querySelector('.phero .lead');
    if (!host || document.querySelector('#dl-box, .dl-box')) return;
    var d = document.createElement('div');
    d.id = 'dl-box';
    d.setAttribute('style', 'margin:18px 0 4px;padding:16px 18px;border:2px solid #111;border-radius:14px;background:#fff7d6;max-width:640px;box-shadow:4px 4px 0 #111');
    var left = days === 1 ? 'Last day today' : days + ' days left';
    d.innerHTML = '<div style="font:600 .78rem/1.2 \'Geist Mono\',monospace;letter-spacing:.06em;text-transform:uppercase;color:#b42318">&#9201; ' + left + '</div>' +
      '<div style="font:700 1.12rem/1.3 Geist,system-ui,sans-serif;margin:6px 0 6px">' + T.head + '</div>' +
      '<div style="font:400 .95rem/1.45 Geist,system-ui,sans-serif;color:#333">' + T.body + '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:12px;align-items:center">' +
      '<a data-dl="book" href="' + BOOK + '" target="_blank" rel="noopener" style="background:#111;color:#fff;padding:10px 16px;border-radius:999px;font:600 .95rem Geist,system-ui,sans-serif;text-decoration:none">' + T.cta + ' &rarr;</a>' +
      '<a data-dl="alt" href="' + T.alt[1] + '" target="_blank" rel="noopener" style="color:#111;font:500 .9rem Geist,system-ui,sans-serif;text-decoration:underline">' + T.alt[0] + '</a></div>';
    host.parentNode.insertBefore(d, host.nextSibling);
    d.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a[data-dl]') : null;
      if (a && window.clarity) { window.clarity('set', 'dl_topic', T.k); window.clarity('event', 'deadline_box_' + a.getAttribute('data-dl')); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();

// The contact panel precedes its toggle in the DOM. Keep its links reachable
// on keyboard open and return focus when dismissing from within the panel.
(function () {
  var toggle = document.getElementById('td-btn');
  var panel = document.getElementById('td-panel');
  var close = panel && panel.querySelector('.td-x');
  if (!toggle || !close) return;
  toggle.addEventListener('click', function (event) {
    if (toggle.getAttribute('aria-expanded') !== 'true') return;
    panel.scrollTop = 0;
    if (event.detail === 0) close.focus({preventScroll: true});
  });
  close.addEventListener('click', function () { toggle.focus({preventScroll: true}); });
  panel.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') toggle.focus({preventScroll: true});
  });
})();
