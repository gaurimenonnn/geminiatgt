const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const colorVar = (c) => `var(--${c})`;
const COLORS = ['blue', 'red', 'yellow', 'green'];
// Analytics events (no-op if the gtag script is blocked)
const track = (name, params = {}) => { try { window.gtag?.('event', name, params); } catch {} };
document.addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (!a) return;
  if (a.closest('#free-gemini')) track('student_offer_click');
  else if (a.id === 'nav-join' || a.id === 'discord-link') track('join_discord_click', { from: a.id === 'nav-join' ? 'nav' : 'join_section' });
  else if (a.id === 'linktree-link') track('social_click', { network: 'Linktree' });
  else if (a.closest('.gigi-action')) track('gigi_shortcut', { target: a.dataset.label });
  else if (a.closest('#socials')) track('social_click', { network: a.textContent });
});
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const replay = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

const club = await fetch('club.json').then((r) => r.json());

// ---------- Static text ----------
document.querySelectorAll('[data-bind]').forEach((el) => { el.textContent = club[el.dataset.bind]; });
$('#nav-join').href = club.joinUrl;
$('#linktree-link').href = club.linktree;
$('#email-link').href = `mailto:${club.contactEmail}`;
$('#insta-link').href = club.instagram;
$('#discord-link').href = club.discord;
// Footer buttons. LinkedIn and Discord stay as "coming soon" placeholders until club.json has their URLs.
const social = (label, url, external = true) => url
  ? `<a href="${url}"${external ? ' target="_blank" rel="noopener"' : ''}>${label}</a>`
  : `<span class="soon" title="Coming soon">${label}</span>`;
$('#socials').innerHTML = [
  social('Instagram', club.instagram),
  social('LinkedIn', club.linkedin),
  social('Gmail', `mailto:${club.contactEmail}`, false),
  social('Discord', club.discord),
].join('');
document.querySelectorAll('[data-bind-offer]').forEach((el) => { el.textContent = club.studentOffer[el.dataset.bindOffer]; });
$('#offer-link').href = club.studentOffer.url;

// ---------- Nav border on scroll ----------
const nav = $('.nav');
addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 8), { passive: true });

// ---------- Product carousel (icons from about.google/products, minus Android) ----------
const gstatic = (path) => `https://www.gstatic.com/marketing-cms/assets/images/${path}=s96-fcrop64=1,00000000ffffffff-rw`;
const products = [
  ['Gemini', 'a4/97/92c1ec494d129f3fb8d7caa91584/gemini-update.png'],
  ['Google Docs', '3f/a8/73db6d7b4aedafe318b3a94d2dc9/logo-docs-2026-color-2x-web-64dp.webp'],
  ['Gmail', '3b/69/c8499c0b4d33a35b4cd4ca975e79/logo-gmail-2026-color-2x-web-64dp.webp'],
  ['Google Sheets', '14/7b/ad10ae6549cba0bbaf0c3545c1c0/logo-sheets-2026-color-2x-web-64dp.webp'],
  ['Google Search', 'a8/cd/13111d7c4969a9969e67ec9ba24e/logo-googleg-gradient-color-2x-web-96dp.webp'],
  ['Chrome', '70/13/80b12e8440858a2adbb93163bbca/chrome.png'],
  ['Google Maps', '55/0e/c70d6751460a973c06968f0b64e0/logo-maps-2025-color-2x-web-96dp.webp'],
  ['YouTube', '58/3f/ac28ee8b450e9e21be9d1626708a/youtube.png'],
  ['Google Photos', 'a7/0a/1e0b030945d4a7464516e82fa508/logo-photos-2025-color-2x-web-64dp.webp'],
];
const icons = (hidden) => products.map(([name, path]) =>
  `<img src="${gstatic(path)}" alt="${hidden ? '' : name}" ${hidden ? 'aria-hidden="true"' : ''} width="40" height="40" loading="eager" />`).join('');
$('#pc-track').innerHTML = icons(false) + icons(true); // doubled for a seamless loop
// Driven from JS rather than a CSS animation so it keeps moving on phones
// (iOS Reduce Motion / Low Power Mode can freeze CSS animations); reduced-motion users get a gentler pace.
const pcTrack = $('#pc-track');
const pcImgs = [...pcTrack.querySelectorAll('img')];
const pcViewport = $('.pc-viewport');
let loopWidth = 0, viewW = 0, arcDrop = 0;
const measure = () => {
  loopWidth = pcImgs[products.length].offsetLeft - pcImgs[0].offsetLeft; // one full set incl. gap
  viewW = pcViewport.clientWidth;
  arcDrop = innerWidth >= 1024 ? 22 : 0; // laptop+ only: how far the edges dip below the middle (px)
};
measure();
addEventListener('resize', measure);
let offset = 0, last = performance.now();
const speed = reduceMotion ? 12 : 30; // px per second
(function tick(now) {
  const dt = Math.min(now - last, 64) / 1000; // clamp so a backgrounded tab doesn't jump
  last = now;
  offset = (offset + speed * dt) % (loopWidth || 1);
  pcTrack.style.transform = `translate3d(${-offset}px, 0, 0)`;
  // Bend the row into a shallow arch: y = drop * u², tilted along the curve's slope.
  const half = viewW / 2;
  for (const img of pcImgs) {
    const u = Math.max(-1.3, Math.min(1.3, (img.offsetLeft + img.offsetWidth / 2 - offset - half) / half));
    img.style.translate = `0 ${(arcDrop * u * u).toFixed(2)}px`;
    img.style.rotate = `${(Math.atan((2 * arcDrop * u) / half) * 180 / Math.PI).toFixed(2)}deg`;
  }
  requestAnimationFrame(tick);
})(last);

// ---------- Hero prompt typewriter ----------
const heroPrompts = [
  'Make me a study guide from my CS 1332 lecture slides',
  'Summarize this group chat thread and draft a reply',
  'Turn my club budget into a chart in Sheets',
  'Find every deadline in my Drive for this week',
  'Plan my finals week around my Calendar',
];
async function typeLoop(el, lines) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  if (reduceMotion) { el.textContent = lines[0]; return; }
  for (let i = 0; ; i = (i + 1) % lines.length) {
    for (const ch of lines[i]) { el.textContent += ch; await wait(38); }
    await wait(1800);
    while (el.textContent) { el.textContent = el.textContent.slice(0, -1); await wait(14); }
    await wait(300);
  }
}
typeLoop($('#hero-prompt'), heroPrompts);

// ---------- Use-case explorer ----------
const chips = $('#tool-chips');
const card = $('#tool-card');
chips.innerHTML = club.integrations.map((t, i) =>
  `<button class="chip" role="tab" data-i="${i}" style="--c:${colorVar(t.color)}" aria-selected="false"><img src="${t.icon}" alt="" width="20" height="20" />${esc(t.product)}</button>`
).join('');
let typing = 0;
function selectTool(i, smooth = true) {
  const t = club.integrations[i];
  chips.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-selected', String(+c.dataset.i === i)));
  // On phones the chips are a sideways-scrolling row; keep the selected one in view (without scrolling the page).
  const sel = chips.querySelector(`.chip[data-i="${i}"]`);
  if (chips.scrollWidth > chips.clientWidth) chips.scrollTo({ left: sel.offsetLeft - chips.clientWidth / 2 + sel.offsetWidth / 2, behavior: smooth ? 'smooth' : 'instant' });
  card.style.setProperty('--c', colorVar(t.color));
  $('#tool-badge').innerHTML = `<img src="${t.icon}" alt="" />`;
  $('#tool-name').textContent = t.product;
  replay(card, 'swap');
  const target = $('#tool-usecase');
  const thinking = $('#tool-thinking');
  thinking.classList.remove('on');
  const run = ++typing;
  if (reduceMotion) { target.textContent = t.useCase; thinking.classList.add('on'); return; }
  target.textContent = '';
  let n = 0;
  (function step() {
    if (run !== typing) return;
    target.textContent = t.useCase.slice(0, ++n);
    if (n < t.useCase.length) setTimeout(step, 14);
    else setTimeout(() => { if (run === typing) thinking.classList.add('on'); }, 250); // Gemini "keeps thinking"
  })();
}
chips.addEventListener('click', (e) => {
  const chip = e.target.closest('.chip');
  if (chip) selectTool(+chip.dataset.i);
});
selectTool(Math.max(0, club.integrations.findIndex((t) => t.product === 'Gemini Notebook')), false);

// ---------- Events ----------
const today = new Date(new Date().toDateString());
const parseDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const upcoming = club.events.filter((e) => parseDate(e.date) >= today).sort((a, b) => a.date.localeCompare(b.date));

function calendarUrl(e) {
  // Google Calendar "template" link. Pulls the start/end hour out of the "6:00 – 7:30 PM" style time string.
  const d = e.date.replaceAll('-', '');
  const m = e.time.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?\s*[–-]\s*(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  let dates = `${d}/${d}`;
  if (m) {
    const to24 = (h, mer) => (+h % 12) + (mer.toUpperCase() === 'PM' ? 12 : 0);
    const endMer = m[6];
    const startMer = m[3] || endMer;
    const pad = (n) => String(n).padStart(2, '0');
    dates = `${d}T${pad(to24(m[1], startMer))}${m[2]}00/${d}T${pad(to24(m[4], endMer))}${m[5]}00`;
  }
  const p = new URLSearchParams({
    action: 'TEMPLATE', text: `${e.title} · ${club.short}`, dates, ctz: 'America/New_York',
    details: e.description, location: e.location,
  });
  return `https://calendar.google.com/calendar/render?${p}`;
}

$('#events-list').innerHTML = upcoming.length
  ? upcoming.map((e, i) => {
      const dt = parseDate(e.date);
      const c = colorVar(COLORS[i % 4]);
      return `<li class="event reveal" style="--c:${c}">
        <div class="event-date"><div class="m">${dt.toLocaleString('en-US', { month: 'short' })}</div><div class="d">${dt.getDate()}</div></div>
        <div>
          <span class="tag">${esc(e.type)}</span>
          <h3>${esc(e.title)}</h3>
          <div class="event-meta"><span>${dt.toLocaleString('en-US', { weekday: 'long' })} · ${esc(e.time)}</span><span>${esc(e.location)}</span></div>
          <p>${esc(e.description)}</p>
        </div>
        <a class="btn btn-ghost btn-small cal-btn" href="${calendarUrl(e)}" target="_blank" rel="noopener">+ Calendar</a>
      </li>`;
    }).join('')
  : '';
if (upcoming.length) $('#events-list').innerHTML = `<ol class="events">${$('#events-list').innerHTML}</ol>`;
else $('#events-list').innerHTML = `<div class="coming-soon reveal">
    <div>
      <span class="soon-pill">Coming soon</span>
      <h3>Our first workshops are on the way.</h3>
      <p>We're lining up hands-on sessions on Gemini, Gemini Notebook, and Gemini in Workspace. Follow ${esc(club.instagramHandle)} so you hear the moment dates drop.</p>
    </div>
    <div class="hero-cta">
      <a class="btn btn-primary" href="${club.instagram}" target="_blank" rel="noopener">Follow ${esc(club.instagramHandle)}</a>
      <a class="btn btn-ghost" href="${club.linktree}" target="_blank" rel="noopener">Linktree</a>
    </div>
  </div>`;

// ---------- Leads ----------
$('#leads').innerHTML = club.leads.map((l) => {
  const initials = l.name.split(' ').map((w) => w[0]).join('');
  return `<article class="lead reveal">
    <div class="headshot">
      <img src="${esc(l.photo)}" alt="${esc(l.name)}" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'initials',textContent:'${initials}'}))" />
    </div>
    <div>
      <h3>${esc(l.name)}</h3>
      <p class="role">${esc(l.role)}</p>
      <div class="lead-facts"><span>${esc(l.major)}</span><span>${esc(l.year)}</span></div>
    </div>
  </article>`;
}).join('');

// ---------- FAQ ----------
$('#faq-list').innerHTML = club.faq.map((f) => `<details class="reveal"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');

// ---------- Scroll reveal ----------
document.querySelectorAll('.section-head, .pillar, .tools, .join').forEach((el) => el.classList.add('reveal'));
const io = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    if (!en.isIntersecting) return;
    en.target.classList.add('in');
    io.unobserve(en.target);
    setTimeout(() => { en.target.style.transitionDelay = ''; }, 1400); // so later hover effects aren't delayed
  });
}, { rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('.reveal').forEach((el) => {
  const i = [...el.parentElement.children].indexOf(el);
  el.style.transitionDelay = `${Math.min(i, 5) * 90}ms`;
  io.observe(el);
});

// ---------- Nav: underline follows the section in view ----------
const navLinks = [...document.querySelectorAll('.nav-links a')];
const spy = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    if (en.isIntersecting) navLinks.forEach((a) => a.classList.toggle('active', a.hash === `#${en.target.id}`));
  });
}, { rootMargin: '-45% 0px -50% 0px' });
navLinks.forEach((a) => { const sec = document.querySelector(a.hash); if (sec) spy.observe(sec); });

// ---------- Material-style ripple on buttons ----------
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.btn, .chip, .socials a, .chat-suggest button');
  if (!el || reduceMotion) return;
  const r = el.getBoundingClientRect();
  const size = Math.max(r.width, r.height) * 2;
  const dot = document.createElement('span');
  dot.className = 'ripple';
  dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
  el.append(dot);
  dot.addEventListener('animationend', () => dot.remove());
});

// ---------- FAQ: animate open/close instead of snapping ----------
$('#faq-list').addEventListener('click', (e) => {
  const summary = e.target.closest('summary');
  if (!summary || reduceMotion) return;
  e.preventDefault();
  const details = summary.parentElement;
  const body = details.querySelector('p');
  if (details.open) {
    details.classList.add('closing');
    body.animate([{ height: `${body.offsetHeight}px`, opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 260, easing: 'cubic-bezier(.3, 0, .8, .15)' })
      .onfinish = () => { details.open = false; details.classList.remove('closing'); };
  } else {
    details.open = true;
    body.animate([{ height: '0px', opacity: 0 }, { height: `${body.offsetHeight}px`, opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2, 0, 0, 1)' });
  }
});

// ---------- Gigi chatbot ----------
const fab = $('#chat-fab');
const panel = $('#chat');
const log = $('#chat-log');
const form = $('#chat-form');
const input = $('#chat-input');
const history = [];

const dock = $('#gigi-dock');
function toggleMenu(open = !dock.classList.contains('open')) {
  dock.classList.toggle('open', open);
  fab.setAttribute('aria-expanded', String(open));
}
function openChat(open = panel.hidden) {
  if (!open) {
    if (panel.hidden || panel.classList.contains('closing')) return;
    if (reduceMotion) { panel.hidden = true; return; }
    panel.classList.add('closing');
    const finish = () => {
      if (!panel.classList.contains('closing')) return;
      panel.hidden = true;
      panel.classList.remove('closing');
    };
    // Only the panel's own exit animation counts (message/typing animations bubble up too).
    const onEnd = (e) => { if (e.target === panel) { panel.removeEventListener('animationend', onEnd); finish(); } };
    panel.addEventListener('animationend', onEnd);
    setTimeout(finish, 320); // fallback: matches the .28s chat-out animation
    return;
  }
  panel.classList.remove('closing');
  if (panel.hidden) track('gigi_chat_open');
  panel.hidden = false;
  if (open) {
    toggleMenu(false);
    if (!log.children.length) addMsg('model', `Hi, I'm Gigi, the Gemini Campus Club mascot! I can answer common questions about the club.`, false);
    input.focus();
  }
}
// Tapping Gigi fans out the shortcuts; if the chat is open, it closes everything instead.
fab.addEventListener('click', () => { replay(fab, 'hop'); if (!panel.hidden) openChat(false); else toggleMenu(); });
$('#open-chat').addEventListener('click', () => openChat(true));
document.addEventListener('click', (e) => { if (!dock.contains(e.target)) toggleMenu(false); });
$('#chat-close').addEventListener('click', () => openChat(false));
document.querySelectorAll('[data-open-chat]').forEach((b) => b.addEventListener('click', () => openChat(true)));
addEventListener('keydown', (e) => { if (e.key === 'Escape') { openChat(false); toggleMenu(false); } });

const suggestions = ['When are events?', 'How do I join?', 'Who runs the club?', 'How do I get Gemini free?', 'What is Gemini Notebook?', 'Do I need to code?'];
$('#chat-suggest').innerHTML = suggestions.map((s) => `<button type="button">${esc(s)}</button>`).join('');
$('#chat-suggest').addEventListener('click', (e) => { if (e.target.matches('button')) send(e.target.textContent); });

function addMsg(role, text, record = true) {
  const el = document.createElement('div');
  el.className = `msg ${role}`;
  el.innerHTML = esc(text).replace(/https?:\/\/[^\s<]+[^\s<.,!?)]/g, (url) => `<a href="${url}" target="_blank" rel="noopener">${url}</a>`);
  log.append(el);
  log.scrollTop = log.scrollHeight;
  if (record) history.push({ role, text });
  return el;
}

form.addEventListener('submit', (e) => { e.preventDefault(); send(input.value); });

async function send(raw) {
  const text = raw.trim();
  if (!text) return;
  input.value = '';
  addMsg('user', text);
  track('gigi_question'); // count only; typed text may contain personal info
  const btn = form.querySelector('button');
  btn.disabled = true;
  const typingEl = document.createElement('div');
  typingEl.className = 'msg model typing';
  typingEl.innerHTML = '<i></i><i></i><i></i><i></i>';
  log.append(typingEl);
  log.scrollTop = log.scrollHeight;

  await new Promise((r) => setTimeout(r, 450));
  const reply = localAnswer(text);
  typingEl.remove();
  addMsg('model', reply);
  btn.disabled = false;
}

// Gigi is a rule-based FAQ helper: keyword intents first, then best word-overlap match against the FAQ list.
function localAnswer(q) {
  const s = q.toLowerCase();
  const has = (...words) => words.some((w) => s.includes(w));
  const faq = (start) => club.faq.find((f) => f.q.startsWith(start)).a;
  const fmt = (e) => `${e.title} on ${parseDate(e.date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}, ${e.time} (${e.location})`;

  if (has('free gemini', 'gemini free', 'gemini for free', 'get gemini', 'ai pro', 'pro plan', 'discount', 'student offer', 'perk')) {
    return `${club.studentOffer.description} Claim it here: ${club.studentOffer.url}`;
  }
  if (has('gigi', 'mascot', 'who are you', 'your name')) return `That's me! ${club.mascot}`;
  if (has('notebooklm', 'notebook lm')) return 'NotebookLM is now officially called Gemini Notebook! Load your lecture slides and readings, then get study guides, quizzes, and Audio Overviews. We have a whole workshop on it.';
  if (has('backed', 'google support', 'affiliated', 'official club')) return `Yes! ${club.short} @ Georgia Tech is backed by Google and run by GT's Google Student Ambassadors.`;
  if (has('partner', 'collab', 'sponsor', 'custom', 'product@gt', 'ai@gt', 'other clubs', 'other orgs')) return faq('Can my org');
  if (has('hackathon', 'hack')) return faq('Will you host');
  // A question naming a specific event ("when is build night?") gets that event.
  const generic = new Set(['gemini', 'workshop', 'event', 'your', 'with', 'when', 'what']);
  const named = upcoming.find((e) => (e.title.toLowerCase().match(/[a-z]{4,}/g) || []).some((w) => !generic.has(w) && s.includes(w)));
  if (named) return `${fmt(named)}. ${named.description}`;
  if (has('next', 'upcoming', 'event', 'workshop', 'when', 'meeting', 'schedule')) {
    if (!upcoming.length) return `Our first workshops are coming soon! Follow ${club.instagramHandle} on Instagram to hear the moment dates drop.`;
    const [next, ...rest] = upcoming;
    return `Next up: ${fmt(next)}. ${next.description}${rest.length ? `\n\nAfter that: ${rest.map((e) => e.title).join(', ')}.` : ''}`;
  }
  if (has('who', 'lead', 'run', 'president', 'ambassador', 'gauri', 'ishita', 'founder')) {
    return `${club.short} is led by ${club.leads.map((l) => l.name).join(' and ')}, Georgia Tech's Google Student Ambassadors. Scroll to the Team section to meet them!`;
  }
  if (has('code', 'coding', 'program', 'experience', 'beginner')) return faq('Do I need');
  if (has('bring', 'laptop', 'need')) return faq('What should');
  if (has('cost', 'free', 'pay', 'price', 'dues')) return faq('How much');
  if (has('often', 'frequen', 'every week')) return faq('How often');
  if (has('join', 'member', 'sign up', 'signup', 'mailing', 'involved')) return `Membership is free and open to every Georgia Tech student. To get started, join our Discord: ${club.discord}`;
  if (has('discord', 'server')) return club.discord ? `Join our Discord: ${club.discord}` : `Our Discord is coming soon! Follow ${club.instagramHandle} on Instagram to hear when it launches.`;
  if (has('instagram', 'insta', 'social') || /\big\b/.test(s)) return `Follow us on Instagram at ${club.instagramHandle}: ${club.instagram}`;
  if (has('linkedin')) return club.linkedin ? `Find us on LinkedIn: ${club.linkedin}` : `Our LinkedIn page is coming soon! For now, follow ${club.instagramHandle} on Instagram.`;
  if (has('linktree', 'links')) return `All our links are here: ${club.linktree}`;
  if (has('contact', 'email', 'reach', 'message')) return `Email us at ${club.contactEmail}, or DM ${club.instagramHandle} on Instagram. We'd love to hear from you!`;
  const tool = club.integrations.find((t) => s.includes(t.product.toLowerCase()));
  if (tool) return `Gemini in ${tool.product} is one of our favorites. For example: ${tool.useCase} We cover it hands-on in our workshops.`;
  if (has('gemini', 'what is', 'what do', 'about', 'purpose', 'club')) return club.mission;
  if (/\b(hi|hello|hey|yo|sup)\b/.test(s)) return 'Hey hey! Ask me about upcoming events, joining, or what Gemini can do across Google apps.';
  const words = s.match(/[a-z]{4,}/g) || [];
  const best = club.faq
    .map((f) => ({ f, score: words.filter((w) => f.q.toLowerCase().includes(w)).length }))
    .sort((a, b) => b.score - a.score)[0];
  if (best?.score) return best.f.a;
  return `I only know the basics about the club, so I'm not sure about that one! Try asking about events, joining, or free Gemini for students, or email ${club.contactEmail}.`;
}
