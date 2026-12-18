const search = document.querySelector('.search input');
const tags = [...document.querySelectorAll('[data-tag]')];
const posts = [...document.querySelectorAll('[data-tags]')].map(el => ({
  el, tags: JSON.parse(el.dataset.tags),
  text: [el.innerText, el.dataset.text].join(' ').toLowerCase(),
}));
search.parentElement.hidden = false;

function showPosts() {
  const query = search.value.trim().toLowerCase();
  const active = tags.find(a => a.hash === location.hash) || tags[0];
  for (const tag of tags) {
    if (tag === active) tag.setAttribute('aria-current', 'true');
    else tag.removeAttribute('aria-current');
  }
  for (const post of posts) {
    post.el.hidden = Boolean(active.dataset.tag && !post.tags.includes(active.dataset.tag))
      || !post.text.includes(query);
  }
  document.querySelector('#no-results').hidden = posts.some(post => !post.el.hidden);
}

search.addEventListener('input', showPosts);
addEventListener('hashchange', showPosts);
showPosts();
