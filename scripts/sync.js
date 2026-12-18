import { mkdir, writeFile } from 'node:fs/promises';
import { fetchPosts } from '../lib/issues.js';

const posts = await fetchPosts({ token: process.env.GITHUB_TOKEN });
await mkdir('.cache', { recursive: true });
await writeFile('.cache/posts.json', JSON.stringify(posts, null, 2));
console.log(`Fetched ${posts.length} posts from GitHub Issues.`);
