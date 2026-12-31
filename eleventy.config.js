import { topics, writingFeed } from './lib/posts.js';

const englishDate = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
});

export default function (config) {
  config.addPassthroughCopy('src/assets');
  for (const font of ['newsreader', 'dm-sans']) {
    const folder = 'node_modules/@fontsource-variable/' + font;
    config.addPassthroughCopy({
      [`${folder}/files/${font}-latin-standard-normal.woff2`]: `assets/${font}.woff2`,
      [`${folder}/LICENSE`]: `assets/${font}-LICENSE.txt`,
    });
  }
  config.addWatchTarget('./backup/');
  config.addWatchTarget('./.cache/posts.json');
  // Preserve the source's calendar day even when the UTC day differs.
  const prettyDate = value => englishDate.format(new Date(value.slice(0, 10)));
  config.addFilter('prettyDate', prettyDate);
  config.addFilter('articleDate', value => {
    const day = prettyDate(value);
    const time = value.match(/T(\d\d:\d\d):\d\d([+-]\d\d:\d\d)$/);
    return time ? day + ' · ' + time[1] + ' UTC' + time[2] : day;
  });
  config.addFilter('rssDate', value => new Date(value).toUTCString());
  config.addFilter('topics', topics);
  config.addFilter('writingFeed', writingFeed);
  config.addFilter('json', value => JSON.stringify(value));
  config.addFilter('hash', encodeURIComponent);
  config.addGlobalData('year', new Date().getUTCFullYear());
  return { dir: { input: 'src', output: '_site' }, templateFormats: ['njk'] };
}
