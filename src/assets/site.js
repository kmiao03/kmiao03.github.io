const theme = document.querySelector('.theme');
const root = document.documentElement;
const menu = document.querySelector('.menu');
const nav = document.querySelector('#navigation');
menu.hidden = false;
function openMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
}
menu.addEventListener('click', () => openMenu(!nav.classList.contains('open')));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) openMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    openMenu(false);
    menu.focus();
  }
});
function updateChrome() {
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue('--paper').trim();
}
updateChrome();
theme.hidden = false;
theme.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'));
theme.addEventListener('click', () => {
  const dark = root.dataset.theme !== 'dark';
  root.dataset.theme = dark ? 'dark' : 'light';
  updateChrome();
  theme.setAttribute('aria-pressed', String(dark));
  try { localStorage.setItem('theme', root.dataset.theme); } catch {}
});

const links = [...document.querySelectorAll('.contents a')];
if (links.length) {
  const sections = links.map(link => document.getElementById(link.getAttribute('href').slice(1)));
  let current;
  function markSection() {
    const index = sections.findLastIndex(section => section.getBoundingClientRect().top <= 110);
    const next = index < 0 ? null : links[index];
    if (current === next) return;
    current?.removeAttribute('aria-current');
    next?.setAttribute('aria-current', 'location');
    current = next;
  }
  markSection();
  addEventListener('scroll', markSection, { passive: true });
  addEventListener('resize', markSection);
}

for (const pre of document.querySelectorAll('.prose pre')) {
  const code = pre.querySelector('code');
  if (!code) continue;
  const language = code.className.replace(/^language-/, '');
  const box = document.createElement('div');
  box.className = 'sample';
  const tools = document.createElement('div');
  tools.textContent = language === 'cpp' ? 'C++' : language || 'Code';
  pre.replaceWith(box);
  box.append(tools, pre);
  if (!navigator.clipboard) continue;
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.textContent = 'Copy code';
  copy.setAttribute('aria-live', 'polite');
  tools.append(copy);
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      copy.textContent = 'Copied';
    } catch {
      copy.textContent = 'Select code to copy';
    }
    setTimeout(() => { copy.textContent = 'Copy code'; }, 2200);
  });
}

if (location.pathname === '/') {
  const links = document.querySelectorAll('.masthead nav a');
  function currentSection() {
    const anchor = ['#work', '#research'].includes(location.hash) ? location.hash : '';
    for (const link of links) {
      if (link.pathname === '/' && link.hash === anchor) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  currentSection();
  addEventListener('hashchange', currentSection);
}
