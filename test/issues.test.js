import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchPosts } from '../lib/issues.js';

function issue(number, fields = {}) {
  return {
    id: 999000 + number,
    number,
    state: 'open',
    user: { id: 113741677 },
    title: 'Reading notes',
    body: '# Notes\r\n\r\nSome *Markdown*.  \r\n',
    labels: [{ name: 'blog' }],
    created_at: '2026-11-13T04:09:49Z',
    ...fields,
  };
}

test('imports the original issue number, date, tags and Markdown without authentication', async () => {
  const intro = issue(1, { title: '博客简介', body: '#  第一篇博客\r\n\r\n原文。\r\n' });
  const posts = await fetchPosts({ fetchImpl(url, options) {
    assert.equal(options.headers.Authorization, undefined);
    return Response.json([intro]);
  } });
  assert.deepEqual(posts, [{
    id: 1, title: '博客简介', date: '2026-11-13T04:09:49Z',
    body: intro.body, tags: ['blog'], lang: 'zh-CN',
  }]);
});

test('excludes PRs, drafts, closed issues, unlabeled issues and other authors', async () => {
  const issues = [
    issue(1, { pull_request: {} }),
    issue(2, { labels: ['blog', 'Draft'] }),
    issue(3, { state: 'closed' }),
    issue(4, { labels: [] }),
    issue(5, { labels: ['blogging'] }),
    issue(6, { user: { id: 99, login: 'kmiao03' } }),
    issue(7, { user: null }),
    issue(8, { labels: [{ name: 'Blog' }, { name: 'C++' }, { name: '阅读' }] }),
  ];
  const posts = await fetchPosts({ fetchImpl: () => Response.json(issues) });
  assert.deepEqual(posts.map(post => post.id), [8]);
  assert.deepEqual(posts[0].tags, ['C++', '阅读']);
  assert.equal(posts[0].lang, 'en');
});

test('detects language from content and only accepts a leading language marker', async () => {
  const issues = [
    issue(1, { body: '中文', labels: ['blog', 'Books'] }),
    issue(2, { body: '<!-- lang: en -->\r\nA note on 中文' }),
    issue(3, { body: '<!-- lang: zh-CN -->\nHello' }),
    issue(4, { body: 'Example\n```\n<!-- lang: zh-CN -->\n```' }),
    issue(5, { body: null }),
  ];
  const posts = await fetchPosts({ fetchImpl: () => Response.json(issues) });
  assert.deepEqual(posts.map(({ id, lang, body }) => [id, lang, body]), [
    [5, 'en', ''],
    [4, 'en', issues[3].body],
    [3, 'zh-CN', 'Hello'],
    [2, 'en', 'A note on 中文'],
    [1, 'zh-CN', '中文'],
  ]);
  assert.deepEqual(posts.at(-1).tags, ['blog', 'Books']);
});

test('paginates, deduplicates and sorts by creation time, newest first', async () => {
  const calls = [];
  const posts = await fetchPosts({ token: 'test-token', fetchImpl(url, options) {
    const { origin, pathname, searchParams } = new URL(url);
    assert.equal(origin + pathname, 'https://api.github.com/repos/kmiao03/kmiao03.github.io/issues');
    assert.equal(searchParams.get('labels'), 'blog');
    assert.equal(searchParams.get('state'), 'open');
    assert.equal(options.headers.Authorization, 'Bearer test-token');
    calls.push(searchParams.get('page'));
    if (calls.length === 1) {
      return Response.json([issue(9), issue(2)], {
        headers: { Link: '<https://api.github.com/repositories/1456123648/issues?page=2>; rel="next"' },
      });
    }
    return Response.json([issue(2), issue(3, { created_at: '2026-12-01T12:00:00Z' })], {
      headers: { Link: '<https://api.github.com/repositories/1456123648/issues?page=1>; rel="prev"' },
    });
  } });
  assert.deepEqual(calls, ['1', '2']);
  assert.deepEqual(posts.map(post => post.id), [3, 9, 2]);
});

test('fails on API errors instead of publishing an empty or partial archive', async () => {
  await assert.rejects(fetchPosts({ fetchImpl: () => new Response(null, { status: 403 }) }), /page 1.*403/);
  await assert.rejects(fetchPosts({ fetchImpl: () => Response.json({}) }), /Invalid GitHub issues/);
});

test('uses original publication time for archives, orders by instant and ignores markers in prose', async () => {
  const stamp = '2023-11-12T01:14:54+08:00';
  const line = '<!-- published: ' + stamp + ' -->\r\n';
  const body = '<!-- summary: Test -->\r\nText';
  const posts = await fetchPosts({ fetchImpl: () => Response.json([
    issue(3, { body: '<!-- lang: en -->\r\n' + line + body }),
    issue(4, { created_at: '2023-11-11T18:00:00Z' }),
    issue(5, { body: 'Quoted example\n' + line }),
  ]) });
  assert.deepEqual(posts.map(p => p.id), [5, 4, 3]);
  assert.equal(posts[2].date, stamp);
  assert.equal(posts[2].body, body);
  assert.equal(posts[0].date, issue(5).created_at);
  await assert.rejects(fetchPosts({ fetchImpl: () => Response.json([
    issue(6, { body: line.replace('11-12', '02-31') }),
  ]) }), /Invalid publication time/);
});
