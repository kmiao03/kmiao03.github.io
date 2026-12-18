import MarkdownIt from 'markdown-it';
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

export function renderPost(post) {
  const html = sanitizeHtml(md.render(post.body), safeOptions);
  const text = extractText(html);
  const han = text.match(/\p{Script=Han}/gu)?.length ?? 0;
  const words = text.match(/[a-z0-9]+/gi)?.length ?? 0;
  const intro = extractText(html.match(/<p>([\s\S]*?)<\/p>/)?.[1] || '') || text;
  return {
    ...post,
    path: post.id === 1 ? '/post/bo-ke-jian-jie.html' : `/blog/${post.id}/`,
    html, text,
    description: intro.length > 155 ? intro.slice(0, 152) + '…' : intro,
    minutes: Math.max(1, Math.ceil(han / 350 + words / 220)),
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
