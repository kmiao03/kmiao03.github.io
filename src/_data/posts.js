import { existsSync, readFileSync } from 'node:fs';
import { renderPost } from '../../lib/posts.js';

export default function posts() {
  const cache = '.cache/posts.json';
  // Offline builds retain the original Markdown verbatim. Pages always runs npm run sync first.
  const source = existsSync(cache) ? JSON.parse(readFileSync(cache, 'utf8')) : [{
    id: 1, title: '博客简介', date: '2026-11-13T04:09:49Z',
    lang: 'zh-CN', tags: ['blog'], body: readFileSync('backup/博客简介.md', 'utf8'),
  }];
  return source.map(renderPost);
}
