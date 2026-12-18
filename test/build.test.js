import { test } from 'node:test';
import assert from 'node:assert/strict';
import Eleventy from '@11ty/eleventy';
import { renderPost } from '../lib/posts.js';

test('a new issue and publication reach the right pages without editing any templates', async () => {
  const article = renderPost({
    id: 700001, title: 'Cache & memory', date: '2026-11-29T09:00:00Z',
    body: 'A line with <b>emphasis</b>.', lang: 'en', tags: ['C++', '阅读'],
  });
  const paper = {
    title: 'A test publication', authors: 'Example Author', year: 2026, venue: 'Example',
    url: 'https://example.org/paper', code: 'https://example.org/code',
  };
  const eleventy = new Eleventy('src', '_site', {
    config(config) {
      config.addGlobalData('posts', [article]);
      config.addGlobalData('site.publications', [paper]);
    },
  });
  const pages = new Map((await eleventy.toJSON()).map(page => [page.url, page.content]));
  assert.match(pages.get('/'), /href="https:\/\/example.org\/paper">A test publication/);
  assert.match(pages.get('/'), /href="https:\/\/example.org\/code"/);
  assert.match(pages.get('/blog/'), /href="#C%2B%2B"/);
  assert.match(pages.get('/blog/'), /href="#%E9%98%85%E8%AF%BB"/);
  assert.match(pages.get(article.path), /issues\/700001\/comments/);
  assert.match(pages.get(article.path), /<b>emphasis<\/b>/);
  assert.match(pages.get('/rss.xml'), /<title>Cache &amp; memory<\/title>/);
  const item = JSON.parse(pages.get('/writing.json')).find(p => p.url.endsWith(article.path));
  assert.equal(item.title, article.title);
  assert.equal(item.date, '2026-11-29');
});
