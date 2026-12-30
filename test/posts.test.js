import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderPost, topics, writingFeed } from '../lib/posts.js';

const intro = {
  id: 1, title: '博客简介', date: '2026-11-13T04:09:49Z', lang: 'zh-CN',
  tags: ['blog'], body: readFileSync('backup/博客简介.md', 'utf8'),
};

test('cover and summary are optional and cannot inject arbitrary image URLs', () => {
  const post = renderPost({ ...intro, body: '<!-- cover: chip8 -->\n<!-- summary: Try A & B -->\n\nBody' });
  assert.equal(post.cover.src, '/assets/chip8.png');
  assert.equal(post.description, 'Try A & B');
  assert.equal(post.text, 'Body');
  assert.ok(!renderPost({ ...intro, body: '<!-- cover: unknown -->\nIntro' }).cover);
  assert.ok(!renderPost({ ...intro, body: '<!-- cover: https://example.com/img -->\nIntro' }).cover);
});

test('anchors are unique for repeated labels and handle non-Latin text and inline markup', () => {
  const post = renderPost({ ...intro, body: '## 你好\n\n### *Hello*\n\n### Hello\n\n## Hello 2' });
  assert.deepEqual(post.sections.map(section => section.id),
    ['section-你好', 'section-hello', 'section-hello-2', 'section-hello-2-2']);
  for (const section of post.sections) assert.ok(post.html.includes('id="' + section.id + '"'));
});

test('the original article keeps its link, photo, Markdown and reading list', () => {
  const post = renderPost(intro);
  assert.equal(post.path, '/post/bo-ke-jian-jie.html');
  assert.match(post.description, /^简单开一个博客.*阅读的总结&输出。$/);
  assert.match(post.html, /src="\/assets\/edmonton.jpg"/);
  assert.match(post.html, /https:\/\/book.douban.com\/subject\/1013208\//);
  assert.match(post.text, /后续计划/);
  assert.match(post.text, /应当是符合我的直觉的。$/);
  assert.deepEqual(writingFeed([post], 'https://kmiao03.github.io'), [{
    title: intro.title, date: '2026-11-13',
    url: 'https://kmiao03.github.io/post/bo-ke-jian-jie.html', lang: 'zh-CN',
  }]);
});

test('titles can change independently from URLs and tags', () => {
  const post = { ...intro, id: 2, tags: ['C++', '阅读'] };
  assert.equal(renderPost(post).path, '/blog/2/');
  assert.equal(renderPost({ ...post, title: 'A new title' }).path, '/blog/2/');
  const counts = topics([intro, post, { tags: ['阅读'] }]);
  assert.deepEqual(counts.find(tag => tag.name === '阅读'), { name: '阅读', count: 2 });
  assert.equal(counts.length, 3);
});

test('keeps code samples, rejects active HTML, and renders entities once', () => {
  const body = 'Reading & writing\n\n```js\nconst n = 1;\n```\n\n' +
    '<script>alert(0)</script><img src="/x" onerror="alert(1)"><a href="javascript:alert(2)">link</a>';
  const post = renderPost({ ...intro, body });
  assert.equal(post.description, 'Reading & writing');
  assert.match(post.html, /hljs-keyword/);
  assert.doesNotMatch(post.html, /onerror|javascript:|<script|alert\(/);
});
