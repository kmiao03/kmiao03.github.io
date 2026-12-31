// The owner can opt into one bilingual post. Both halves use the normal sanitizer.
// Never interpret issue text as template code, a script path or an output path.
export function webshopPost(post, render) {
  const parts = post.body.replaceAll('\r\n', '\n').split('\n<!-- webshop: zh-CN -->\n');
  if (parts.length === 1) return render(post);
  const heading = parts[1].trimStart().match(/^# ([^\n]+)\n+/);
  if (parts.length !== 2 || !heading || post.lang !== 'en') throw Error('Invalid WebShop translation');

  function page(title, body, lang) {
    const source = body.replace(/^<!-- webshop: (trip|clicks|split) -->$/gm, 'WebShopWidget-$1');
    const page = render({ ...post, title, body: source, lang }, lang === 'en' ? 'section-appendix' : 'section-附录');
    for (const name of ['trip', 'clicks', 'split']) {
      const token = '<p>WebShopWidget-' + name + '</p>';
      if (page.html.split(token).length !== 2) throw Error('Missing or duplicate WebShop widget ' + name);
      page.html = page.html.replace(token, '<div hidden data-webshop="' + name + '"></div>');
    }
    return { ...page, webshop: true };
  }

  // GitHub resolves the issue's Markdown reference links across both languages.
  const references = parts[1].match(/^\[ws-\d+\]: https:\/\/[^\s]+$/gm) || [];
  const en = page(post.title, parts[0] + '\n\n' + references.join('\n'), 'en');
  const translated = parts[1].trimStart().slice(heading[0].length).replace(/^<!-- zh-summary:/, '<!-- summary:');
  const zh = page(heading[1], translated, 'zh-CN');
  zh.path = en.path + 'zh/';
  zh.alternate = en.path;
  en.alternate = zh.path;
  en.translation = zh;
  return en;
}
