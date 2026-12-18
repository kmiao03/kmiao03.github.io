const theme = document.querySelector('.theme');
const root = document.documentElement;
theme.hidden = false;
theme.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'));
theme.addEventListener('click', () => {
  const dark = root.dataset.theme !== 'dark';
  root.dataset.theme = dark ? 'dark' : 'light';
  theme.setAttribute('aria-pressed', String(dark));
  try { localStorage.setItem('theme', root.dataset.theme); } catch {}
});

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
