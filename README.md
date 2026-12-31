# Kexuan Miao

[Homepage](https://kmiao03.github.io/) · [Blog](https://kmiao03.github.io/blog/) · [RSS](https://kmiao03.github.io/rss.xml)

Eleventy builds this site from a small set of templates and Markdown in GitHub Issues. The site deploys to GitHub Pages through Actions. Generated HTML stays out of the source branch.

## Write or edit a post

1. Open a [new blog post](https://github.com/kmiao03/kmiao03.github.io/issues/new?template=blog.md) as `kmiao03`. The template selects the existing `blog` label.
2. Use the issue title as the headline. Write Markdown in the body. The first paragraph doubles as the excerpt. Drag an image into the editor to upload it.
3. Add any other labels you want as tags. Create a label in GitHub first if it doesn't exist.
4. Submit the issue. The [Pages workflow](https://github.com/kmiao03/kmiao03.github.io/actions/workflows/pages.yml) rebuilds the homepage, archive, tags, search, RSS and profile feed. Edit the same issue to update the post.

Closing the issue or removing `blog` takes it off the site. Reopening a labeled post restores it. For a draft, leave off `blog` or create and apply the `draft` label. **Issues in this repository are public, including drafts.** Keep private notes offline.

New posts use `/blog/<issue number>/`, so a title edit keeps the link intact. [博客简介](https://github.com/kmiao03/kmiao03.github.io/issues/1) retains its original path, `/post/bo-ke-jian-jie.html`. The old `/tag.html#blog` address forwards to the archive.

The language defaults to Chinese for posts containing Han characters and English otherwise. To override it, put `<!-- lang: en -->` or `<!-- lang: zh-CN -->` on the first line of the issue body.

Readers can see replies beneath a post and sign in to GitHub to comment on its source issue. If the public API is unavailable, the link to the thread still works. Only open posts by the site owner with the `blog` label enter the archive.

### Optional covers and excerpts

After any language marker, add `<!-- cover: chip8 -->` on its own line to use the emulator artwork. New covers need an entry in the `covers` map in `lib/posts.js` and an image in `src/assets`. Follow the cover line with an optional `<!-- summary: A short description goes here. -->` of up to 155 characters. You can use a summary without a cover. Otherwise the first paragraph supplies the excerpt.

## Update the homepage

- Change the bio and links in [src/index.njk](src/index.njk).
- Edit [src/_data/site.json](src/_data/site.json) for research interests, experience, contact details and publications.
- Replace `src/assets/kexuan.jpg` to change the portrait and social preview.
- Add an object to the `publications` array to show the publications section. The `code` link is optional.

```json
{
  "title": "Paper title",
  "authors": "Authors in publication order",
  "venue": "Conference or journal",
  "year": 2026,
  "url": "https://example.org/paper",
  "code": "https://github.com/owner/project"
}
```

## Preview locally

Use Node.js 24 and run these commands in the repository root.

```sh
npm ci --ignore-scripts
npm run sync
npm run dev
```

`npm run sync` reads the public API and caches articles under `.cache/`. Run it again after editing an issue. For an offline first build, skip sync and Eleventy uses the original [Markdown backup](backup/博客简介.md). The backup is an archive. Edit issue #1 to change the live post.

Run `npm test` and `npm run build` to check the project and generate `_site/`. A pull request builds without deploying. Pushes to `main` and owner article changes deploy from a clean runner. A failed sync stops deployment. To force a refresh, choose **Build and publish site → Run workflow** on the main branch. The Pages source must be **GitHub Actions**.

## GitHub profile

[The profile repository](https://github.com/kmiao03/kmiao03) reads [writing.json](https://kmiao03.github.io/writing.json) hourly. Each item has `title`, `date`, `url` and `lang`. Entries are newest first. On the first rollout deploy the site first, then enable the profile workflow. No cross-repository write token is required.

### Migrating older posts

Place an optional `<!-- published: 2023-11-12T01:14:54+08:00 -->` on its own line
after the language marker and before the cover or summary. Include seconds and a numeric
UTC offset. The site displays the original local date, sorts by the publication instant,
and converts that instant to GMT in RSS. Without the marker it uses GitHub creation time.
