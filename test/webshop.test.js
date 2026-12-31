import { test } from 'node:test';
import assert from 'node:assert/strict';
import Eleventy from '@11ty/eleventy';
import { renderPost } from '../lib/posts.js';

test('one WebShop issue, two sanitized pages and one writing entry', async () => {
  const content = ['trip', 'clicks', 'split'].map(x => '<!-- webshop: ' + x + ' -->').join('\n\n');
  const post = renderPost({
    id: 712345, lang: 'en', title: 'A question', date: '2026-12-30T20:00:00Z', tags: [],
    body: [content, '<!-- webshop: zh-CN -->', '# 中文', '<!-- zh-summary: 摘要 -->', content, '<script>invalid()</script>'].join('\r\n\r\n'),
  });
  assert.equal(post.translation.description, '摘要');
  const builder = new Eleventy('src', '_site', {
    config(config) { config.addGlobalData('posts', [post]); },
  });
  const pages = new Map((await builder.toJSON()).map(p => [p.url, p.content]));
  const english = pages.get('/blog/712345/');
  const chinese = pages.get('/blog/712345/zh/');
  assert.match(english, /href="\/blog\/712345\/zh\/"/);
  assert.match(chinese, /<html lang="zh-CN">/);
  assert.match(chinese, /issues\/712345\/comments/);
  assert.doesNotMatch(chinese, /invalid\(\)/);
  const entries = JSON.parse(pages.get('/writing.json')).filter(p => p.url.includes('/712345/'));
  assert.equal(entries.length, 1);
  assert.ok(entries[0].url.endsWith(post.path));
  assert.equal(pages.get('/rss.xml').split('/712345/</link>').length, 2);
  assert.doesNotMatch(pages.get('/rss.xml'), /\/712345\/zh\//);
});
