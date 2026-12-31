// Emit both languages from a single issue. Feeds and archives still see one post.
export default {
  pagination: {
    data: 'posts', size: 1, alias: 'post',
    before(posts) {
      return posts.flatMap(post => post.translation ? [post, post.translation] : [post]);
    },
  },
};
