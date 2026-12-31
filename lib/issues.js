const ownerId = 113741677;
const issuesUrl = 'https://api.github.com/repos/kmiao03/kmiao03.github.io/issues';
const languageMarker = /^\s*<!--\s*lang:\s*(en|zh-CN)\s*-->[ \t]*(?:\r?\n|$)/i;

// Optional original publication time for archived writing, after the language marker.
const publishedMarker = /^<!-- published: (\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d) -->[ \t]*(?:\r?\n|$)/;

function toPost(issue) {
  if (issue.pull_request || issue.state !== 'open' || issue.user?.id !== ownerId) return;

  const labels = issue.labels.map(label => typeof label === 'string' ? label : label.name);
  const names = labels.map(label => label.toLowerCase());
  if (!names.includes('blog') || names.includes('draft')) return;

  const tags = labels.filter(label => label.toLowerCase() !== 'blog');
  // Preserve the original /tag.html#blog link even if the intro gains other labels.
  if (issue.number === 1 || !tags.length) tags.unshift('blog');

  const raw = issue.body ?? '';
  const marker = raw.match(languageMarker);
  const chinese = marker
    ? marker[1].toLowerCase() === 'zh-cn'
    : /\p{Script=Han}/u.test(issue.title + raw);

  const body = marker ? raw.slice(marker[0].length) : raw;
  const published = body.match(publishedMarker);
  const original = published?.[1];
  if (original && (!Number.isFinite(Date.parse(original)) ||
      new Date(original.slice(0, 19) + 'Z').toISOString().slice(0, 19) !== original.slice(0, 19))) {
    throw new Error('Invalid publication time on issue ' + issue.number);
  }

  return {
    id: issue.number,
    title: issue.title,
    date: original || issue.created_at,
    body: published ? body.slice(published[0].length) : body,
    tags,
    lang: chinese ? 'zh-CN' : 'en',
  };
}

export async function fetchPosts({ token, fetchImpl = fetch } = {}) {
  const headers = { Accept: 'application/vnd.github+json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const url = new URL(issuesUrl);
  url.search = new URLSearchParams({
    creator: 'kmiao03', state: 'open', labels: 'blog',
    sort: 'created', direction: 'asc', per_page: '100',
  });

  const posts = new Map();
  for (let page = 1; ; page++) {
    // Request successive pages only from our fixed endpoint, never a header-supplied host.
    url.searchParams.set('page', String(page));
    const response = await fetchImpl(url.href, { headers, signal: AbortSignal.timeout(30_000) });
    if (!response.ok) {
      throw new Error(`GitHub issues page ${page} returned HTTP ${response.status} ${response.statusText}`);
    }
    const issues = await response.json();
    if (!Array.isArray(issues)) throw new Error(`Invalid GitHub issues response on page ${page}`);

    for (const issue of issues) {
      const post = toPost(issue);
      if (post) posts.set(post.id, post);
    }
    if (!/\brel="next"/i.test(response.headers.get('link'))) break;
  }
  return [...posts.values()].sort((a, b) => Date.parse(b.date) - Date.parse(a.date) || b.id - a.id);
}
