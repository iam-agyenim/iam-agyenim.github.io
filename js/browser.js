/* ==========================================================================
   Project browser: a small widget for flipping through my projects without
   opening a page for each one. Small cards, a filter row, and a preview with
   previous / next. "Read how I made it" opens the full write-up window.

   window.ProjectBrowser(root, { projects, categories, selected })
   - projects:   the project list from content.json
   - categories: [{ id, label }] for the filter row
   - selected:   project ids to show first, under "Selected work"
   ========================================================================== */

window.ProjectBrowser = (() => {
  const { esc, rich, safeUrl, toEmbed } = window.PF;

  // A YouTube id from a normal video link. Shorts are tall, so they make poor thumbnails.
  const ytId = (u = '') => {
    const m = /youtu\.be\/([\w-]{11})|youtube\.com\/(?:watch\?v=|embed\/)([\w-]{11})/.exec(String(u));
    return m ? m[1] || m[2] : '';
  };
  const blocks = (p) => ((p.doc && p.doc.blocks) || []).filter((b) => b && !b.draft);
  const firstVideo = (p) => (p.media && p.media.embed) || (blocks(p).find((b) => b.type === 'embed' && b.data && b.data.url) || { data: {} }).data.url || '';
  const firstImage = (p) => ((blocks(p).find((b) => b.type === 'image' && b.data && b.data.file) || { data: {} }).data.file || {}).url || '';

  function picture(p) {
    const m = p.media || {};
    const alt = esc(m.alt || p.title);
    if (m.image) return `<img src="${esc(safeUrl(m.image))}" alt="${alt}" loading="lazy" />`;
    const yt = ytId(firstVideo(p));
    if (yt) return `<img src="https://i.ytimg.com/vi/${yt}/hqdefault.jpg" alt="${alt}" loading="lazy" />`;
    const im = firstImage(p);
    if (im) return `<img src="${esc(safeUrl(im))}" alt="${alt}" loading="lazy" />`;
    return (window.ART[m.art] || window.ART.board).svg;
  }
  const inProgress = (p) => /in progress|pre-launch/i.test(`${p.meta || ''} ${p.pitch || ''}`);

  return function ProjectBrowser(root, { projects = [], categories = [], selected = [] } = {}) {
    const byId = new Map(projects.map((p) => [p.id, p]));
    const picks = selected.map((id) => byId.get(id)).filter(Boolean);
    const ordered = [...picks, ...projects.filter((p) => !selected.includes(p.id))];
    const filters = [
      ...(picks.length ? [{ id: 'selected', label: 'Selected work' }] : []),
      { id: 'all', label: `All (${projects.length})` },
      ...categories.filter((c) => projects.some((p) => (p.categories || []).includes(c.id))),
    ];
    let filter = filters[0].id;
    let current = null;

    const list = () => (filter === 'selected' ? picks : filter === 'all' ? ordered : ordered.filter((p) => (p.categories || []).includes(filter)));

    root.classList.add('pw');
    root.innerHTML = `
      <div class="pw-filters" role="group" aria-label="Filter projects">
        ${filters.map((f) => `<button type="button" class="chip" data-pw-filter="${esc(f.id)}" aria-pressed="false">${esc(f.label)}</button>`).join('')}
      </div>
      <div class="pw-view" hidden aria-live="polite"></div>
      <ul class="pw-grid"></ul>`;
    const grid = root.querySelector('.pw-grid');
    const view = root.querySelector('.pw-view');

    function drawGrid() {
      root.querySelectorAll('[data-pw-filter]').forEach((b) => {
        const on = b.dataset.pwFilter === filter;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on);
      });
      grid.innerHTML = list().map((p) => `
        <li>
          <button type="button" class="pw-card" data-pw-show="${esc(p.id)}" aria-current="${current && current.id === p.id}">
            <span class="pw-thumb">${picture(p)}${inProgress(p) ? '<em class="pw-flag">In progress</em>' : p.featured ? '<em class="pw-flag">Featured</em>' : ''}</span>
            <span class="pw-label mono">${esc(p.label || '')}</span>
            <b class="pw-title">${esc(p.title)}</b>
            <span class="pw-pitch">${rich(p.pitch || '')}</span>
          </button>
        </li>`).join('');
    }

    function show(p, scroll = true) {
      current = p;
      const items = list();
      const i = items.indexOf(p);
      const video = firstVideo(p);
      const links = (p.links || []).filter((l) => l && l.url);
      view.innerHTML = `
        <div class="pw-media">
          ${picture(p)}
          ${video ? `<button type="button" class="pw-play" data-pw-video="${esc(toEmbed(video))}" aria-label="Play the ${esc(p.title)} video"><span aria-hidden="true">▶</span> Watch</button>` : ''}
        </div>
        <div class="pw-info">
          <p class="pw-label mono">${[p.label, ...String(p.meta || '').split('·')].map((s) => String(s || '').trim()).filter((s, i, all) => s && all.findIndex((x) => x.toLowerCase() === s.toLowerCase()) === i).map(esc).join(' · ')}</p>
          <h3 class="pw-name">${esc(p.title)}</h3>
          <p>${rich(p.pitch || '')}</p>
          ${(p.tools || []).length ? `<p class="pw-tools mono">${p.tools.slice(0, 6).map(esc).join(' · ')}</p>` : ''}
          <div class="pw-actions">
            <button type="button" class="btn small" data-open="p/${esc(p.id)}">Read how I made it →</button>
            ${links.map((l) => `<a class="btn small ghost" href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join('')}
          </div>
        </div>
        <div class="pw-nav">
          <button type="button" class="pw-step" data-pw-step="-1" aria-label="Previous project"${items.length < 2 ? ' disabled' : ''}>←</button>
          <span class="mono">${i + 1} / ${items.length}</span>
          <button type="button" class="pw-step" data-pw-step="1" aria-label="Next project"${items.length < 2 ? ' disabled' : ''}>→</button>
          <button type="button" class="pw-close" data-pw-close aria-label="Close preview">×</button>
        </div>`;
      view.hidden = false;
      grid.querySelectorAll('.pw-card').forEach((c) => c.setAttribute('aria-current', c.dataset.pwShow === p.id));
      if (scroll) view.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }

    function hide() {
      current = null;
      view.hidden = true;
      view.innerHTML = '';
      grid.querySelectorAll('.pw-card').forEach((c) => c.setAttribute('aria-current', 'false'));
    }

    root.addEventListener('click', (e) => {
      const f = e.target.closest('[data-pw-filter]');
      if (f) { filter = f.dataset.pwFilter; if (current && !list().includes(current)) hide(); drawGrid(); return; }
      const card = e.target.closest('[data-pw-show]');
      if (card) { const p = byId.get(card.dataset.pwShow); if (current === p) hide(); else show(p); return; }
      const step = e.target.closest('[data-pw-step]');
      if (step && current) {
        const items = list();
        const n = (items.indexOf(current) + Number(step.dataset.pwStep) + items.length) % items.length;
        show(items[n], false);
        return;
      }
      if (e.target.closest('[data-pw-close]')) { const id = current && current.id; hide(); const c = id && grid.querySelector(`[data-pw-show="${CSS.escape(id)}"]`); if (c) c.focus(); return; }
      const play = e.target.closest('[data-pw-video]');
      if (play) {
        const frame = document.createElement('iframe');
        frame.src = play.dataset.pwVideo + (play.dataset.pwVideo.includes('?') ? '&' : '?') + 'autoplay=1';
        frame.title = `${current ? current.title : 'Project'} video`;
        frame.allow = 'autoplay; fullscreen';
        frame.allowFullscreen = true;
        play.parentElement.replaceChildren(frame);
      }
    });
    root.addEventListener('keydown', (e) => {
      if (!current || !['ArrowLeft', 'ArrowRight'].includes(e.key) || e.target.closest('input, textarea')) return;
      const btn = view.querySelector(`[data-pw-step="${e.key === 'ArrowLeft' ? -1 : 1}"]`);
      if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
    });

    drawGrid();
    return { show: (id) => byId.has(id) && show(byId.get(id)), hide };
  };
})();
