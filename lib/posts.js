import MarkdownIt from 'markdown-it';
import { webshopPost } from './webshop.js';
import sanitizeHtml from 'sanitize-html';
import hljs from 'highlight.js/lib/common';

const md = new MarkdownIt({
  html: true, linkify: true, breaks: true,
  highlight(source, language) {
    return language && hljs.getLanguage(language)
      ? hljs.highlight(source, { language }).value : '';
  },
});

const edmonton = 'https://github.com/user-attachments/assets/9f928158-c423-4253-8dc6-f1e02b8b4cdf';
const safeOptions = {
  allowedTags: [...sanitizeHtml.defaults.allowedTags, 'img', 'details', 'summary', 'kbd', 'del', 'sup', 'sub'],
  allowedAttributes: {
    a: ['href', 'title'], img: ['alt', 'width', 'height', 'src', 'title', 'loading'],
    code: ['class'], span: ['class'], ol: ['start'],
  },
  allowedClasses: { span: ['hljs-*'], code: ['language-*'] },
  allowedSchemes: ['https', 'http', 'mailto'],
  allowedSchemesByTag: { img: ['https'] },
  allowProtocolRelative: false,
  transformTags: {
    h1: 'h2',
    img(tagName, attribs) {
      if (attribs.src === edmonton) {
        attribs.src = '/assets/edmonton.jpg';
        attribs.alt = '十月的埃德蒙顿';
      }
      return { tagName, attribs: { ...attribs, loading: 'lazy' } };
    },
  },
};

function extractText(html) {
  const escaped = sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} });
  return md.utils.unescapeAll(escaped).replace(/\s+/g, ' ').trim();
}

const covers = new Map([
  ['chip8', { src: '/assets/chip8.png', width: 650, height: 352, theme: 'chip8',
    alt: 'Timendus’ CHIP-8 test suite running in the emulator' }],
]);

export function renderPost(post) {
  return webshopPost(post, renderPage);
}

function readingMinutes(text) {
  const han = text.match(/\p{Script=Han}/gu)?.length ?? 0;
  const words = text.match(/[a-z0-9]+/gi)?.length ?? 0;
  return Math.max(1, Math.ceil(han / 350 + words / 220));
}

function renderPage(post, appendixId = '') {
  const marker = post.body.match(/^<!-- cover: ([a-z0-9-]+) -->\s*/);
  const cover = marker && covers.get(marker[1]);
  const remainder = marker ? post.body.slice(marker[0].length) : post.body;
  const summary = remainder.match(/^<!-- summary: ([^\r\n<>]{1,155}) -->\s*/);
  const body = summary ? remainder.slice(summary[0].length) : remainder;
  const sections = [];
  const ids = new Set();
  // Add only generated IDs, after filtering any attributes supplied by the author.
  const html = sanitizeHtml(md.render(body), safeOptions).replace(
    /<h([23])>([\s\S]*?)<\/h\1>/g, (heading, level, inner) => {
      const label = extractText(inner);
      if (!label) return heading;
      const slug = label.toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'heading';
      const base = 'section-' + slug;
      let id = base;
      for (let i = 2; ids.has(id); i++) id = base + '-' + i;
      ids.add(id);
      sections.push({ id, label, level });
      return `<h${level} id="${id}">${inner}</h${level}>`;
    });
  const text = extractText(html);
  const appendix = appendixId ? html.indexOf('<h2 id="' + appendixId + '">') : -1;
  const intro = summary?.[1] || extractText(html.match(/<p>([\s\S]*?)<\/p>/)?.[1] || '') || text;
  return {
    ...post,
    path: post.id === 1 ? '/post/bo-ke-jian-jie.html' : `/blog/${post.id}/`,
    html, text, sections, cover,
    description: intro.length > 155 ? intro.slice(0, 154).replace(/\s+\S*$/, '') + '…' : intro,
    minutes: readingMinutes(text),
    ...(appendix > 0 && { mainMinutes: readingMinutes(extractText(html.slice(0, appendix))) }),
  };
}

export function topics(posts) {
  const tags = [...new Set(posts.flatMap(post => post.tags))];
  return tags.sort((a, b) => a.localeCompare(b, 'en')).map(name => ({
    name,
    count: posts.filter(post => post.tags.includes(name)).length,
  }));
}

export function writingFeed(posts, url) {
  return posts.map(post => ({
    title: post.title, date: post.date.slice(0, 10), url: url + post.path, lang: post.lang,
  }));
}
