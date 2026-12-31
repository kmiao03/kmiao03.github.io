(() => {
  const zh = document.documentElement.lang === 'zh-CN';
  const view = document.querySelector('.prose');
  const nav = document.querySelector('.subnav');
  for (const slot of view.querySelectorAll('[data-webshop]')) {
    const name = slot.dataset.webshop;
    const widget = document.getElementById('ws-' + name).content.firstElementChild.cloneNode(true);
    if (name === 'split') {
      const table = slot.nextElementSibling;
      if (table?.tagName !== 'TABLE' || table.tBodies[0]?.rows.length !== 4) continue;
      widget.querySelector('figcaption').before(table);
    }
    slot.replaceWith(widget);
  }
  function followSection() {
    if (nav?.querySelector('[aria-current]')) nav.open = true;
  }
  window.addEventListener('scroll', followSection, { passive: true });
  followSection();

  const trip = view.querySelector('.trip');
  const slider = trip.querySelector('input');
  const actions = JSON.parse(trip.dataset.steps);
  function seek(value) {
    const n = Math.min(actions.length, Math.max(1, value));
    const [title, kind] = actions[n - 1];
    const status = n + ' / ' + actions.length;
    slider.value = n;
    slider.setAttribute('aria-valuetext', status + ' · ' + kind + ' · ' + title);
    trip.querySelector('.trip-pos').textContent = status;
    trip.querySelector('output').textContent = kind + ' · ' + title;
    trip.querySelector('.trip-count').textContent = zh
      ? '1 次搜索 · ' + (n - 1) + ' 次点击'
      : '1 search · ' + (n - 1) + (n === 2 ? ' click' : ' clicks');
    trip.querySelectorAll('i').forEach((bar, j) => {
      bar.classList.toggle('past', j < n - 1);
      bar.classList.toggle('now', j === n - 1);
    });
    trip.querySelectorAll('[data-jump]').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.jump) === n));
    trip.querySelector('[data-delta="-1"]').disabled = n === 1;
    trip.querySelector('[data-delta="1"]').disabled = n === actions.length;
  }
  slider.oninput = () => seek(+slider.value);
  trip.querySelectorAll('[data-jump]').forEach(b => b.onclick = () => seek(+b.dataset.jump));
  trip.querySelectorAll('[data-delta]').forEach(b => b.onclick = () => seek(+slider.value + Number(b.dataset.delta)));
  seek(2);

  const panel = view.querySelector('.interactive');
  if (panel) {
    const notes = zh ? [
      '68 条验证样本全在训练集里。', '重叠消失了。训练集还少十条，测试集还少四条。',
      '找回了 14 条，但 68 条验证样本仍在训练集里。', '标准化后，2,197 对样本逐组与 GitHub 轨迹吻合，重复次数也相同。'
    ] : [
      'All 68 development pairs also appear in training.', 'The overlap is gone. Ten training and four test pairs are missing.',
      'The lookup recovers 14 pairs, but all 68 development pairs are still in training.',
      'All 2,197 normalized pairs match the GitHub trajectories, including repeats.'
    ];
    function paint() {
      const row = +panel.querySelector('.boundary').checked + 2 * panel.querySelector('.raw').checked;
      panel.querySelectorAll('tbody tr').forEach((tr, i) => tr.classList.toggle('mark', i === row));
      panel.querySelector('figcaption').textContent = notes[row];
    }
    panel.addEventListener('change', paint);
    paint();
  }
})();
