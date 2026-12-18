const thread = document.getElementById('comments');
const statusLine = thread.querySelector('[role="status"]');
const replies = thread.querySelector('.replies');
const more = thread.querySelector('.more');
const zh = document.documentElement.lang === 'zh-CN';
let page = 1;

async function loadComments() {
  more.disabled = true;
  statusLine.textContent = zh ? '正在加载评论…' : 'Loading comments…';
  try {
    const response = await fetch(thread.dataset.api + '?per_page=30&page=' + page, {
      headers: { Accept: 'application/vnd.github.text+json' },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error('Unavailable');
    const comments = await response.json();
    for (const comment of comments) {
      const article = document.createElement('article');
      const author = document.createElement('strong');
      author.textContent = comment.user?.login || 'ghost';
      const date = document.createElement('time');
      date.dateTime = comment.created_at;
      date.textContent = date.dateTime.slice(0, 10);
      const body = document.createElement('p');
      body.textContent = comment.body_text ?? comment.body;
      article.append(author, date, body);
      replies.append(article);
    }
    page++;
    more.hidden = !/rel="next"/.test(response.headers.get('link'));
    statusLine.textContent = replies.childElementCount ? '' :
      (zh ? '还没有评论。欢迎来聊聊！' : 'No comments yet. Start the conversation on GitHub.');
  } catch {
    statusLine.textContent = zh ? '暂时无法加载评论，可以在 GitHub 上查看。' :
      'Comments couldn’t load here. You can read them on GitHub.';
  } finally {
    more.disabled = false;
  }
}

more.addEventListener('click', loadComments);
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      observer.disconnect();
      loadComments();
    }
  }, { rootMargin: '400px' });
  observer.observe(thread);
} else loadComments();
