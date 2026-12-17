/* ==========================================================================
   Photos: albums down the side, an uncropped grid, and a dark viewer with
   arrow keys and swipe. Used by the Photos window and by Simple view.
   Everything comes from `photography` in content.json:
     { intro, albums: [{ title, note, photos: [{ src, thumb, w, h, title, place, year, alt }] }] }
   ========================================================================== */

window.PHOTOS = (() => {
  const { esc, rich, safeUrl } = window.PF;
  const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

  // Albums that have something in them. Each photo remembers its album.
  const albums = (D) => (((D || {}).photography || {}).albums || [])
    .map((a) => ({ ...a, photos: (a.photos || []).filter((p) => p && p.src).map((p) => ({ ...p, album: a.title || '' })) }))
    .filter((a) => a.photos.length);
  // Empty albums are only my business: the icon stays off the live site until there are photos.
  const ready = (D) => LOCAL || albums(D).length > 0;

  const where = (p) => [p.place, p.year].filter(Boolean).join(', ');
  const alt = (p) => p.alt || [p.title, where(p)].filter(Boolean).join(', ') || `Photograph${p.album ? ` from ${p.album}` : ''}`;

  function grid(photos) {
    return `<ul class="ph-grid">${photos.map((p, i) => {
      const r = p.w && p.h ? p.w / p.h : 1.5;
      return `<li style="--r:${r.toFixed(4)}"><button type="button" data-photo="${i}" aria-label="Open photo: ${esc(alt(p))}"><img src="${esc(safeUrl(p.thumb || p.src))}" alt="" loading="lazy" decoding="async" /></button></li>`;
    }).join('')}</ul>`;
  }
  const wire = (scope, photos) => scope.querySelectorAll('[data-photo]').forEach((b) => b.addEventListener('click', () => show(photos, +b.dataset.photo)));

  /* ---------------------------------------------------------- window */
  function app(body, D) {
    const list = albums(D);
    if (!list.length) {
      body.innerHTML = `<div class="pad ph-empty"><h3 class="case-title small">No photos yet</h3>
        <p class="muted">Add them in the <a href="/admin/" target="_blank">admin</a>, under Photography. Until then this icon only shows on your computer, not on the live site.</p></div>`;
      return;
    }
    const intro = (D.photography || {}).intro;
    const every = list.flatMap((a) => a.photos);
    const tabs = list.length > 1 ? [{ title: 'All photos', note: intro, photos: every }, ...list] : [{ ...list[0], note: [intro, list[0].note].filter(Boolean).join('\n\n') }];
    body.classList.add('flush');
    body.innerHTML = `
      <div class="ph-app${tabs.length > 1 ? '' : ' solo'}">
        ${tabs.length > 1 ? `<nav class="ph-side" aria-label="Albums">${tabs.map((t, i) => `<button type="button" data-tab="${i}"><span>${esc(t.title || 'Untitled')}</span><small>${t.photos.length}</small></button>`).join('')}</nav>` : ''}
        <div class="ph-main"></div>
      </div>`;
    const main = body.querySelector('.ph-main');
    const pick = (i) => {
      const t = tabs[i];
      body.querySelectorAll('[data-tab]').forEach((b, n) => { b.classList.toggle('on', n === i); b.setAttribute('aria-pressed', n === i); });
      main.innerHTML = `
        <h3 class="case-title small">${esc(t.title || 'Photos')}</h3>
        ${notes(t.note)}
        ${grid(t.photos)}`;
      main.scrollTop = 0;
      wire(main, t.photos);
    };
    body.querySelectorAll('[data-tab]').forEach((b, i) => b.addEventListener('click', () => pick(i)));
    pick(0);
  }
  const notes = (s) => String(s || '').split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean).map((t) => `<p class="ph-note">${rich(t)}</p>`).join('');

  /* ----------------------------------------------------- simple view */
  // A short preview; the rest is one click away in the Photos window.
  const PREVIEW = 6;
  function preview(D) {
    const list = albums(D);
    if (!list.length) return [];
    // take turns between albums so each one is represented
    const out = [];
    for (let i = 0; out.length < PREVIEW && list.some((a) => a.photos[i]); i++) list.forEach((a) => { if (a.photos[i] && out.length < PREVIEW) out.push(a.photos[i]); });
    return out;
  }
  function simple(D) {
    const some = preview(D);
    if (!some.length) return '';
    const total = albums(D).reduce((n, a) => n + a.photos.length, 0);
    return `<section id="s-photos"><h2 class="kicker">Photography</h2>
      ${notes((D.photography || {}).intro)}
      ${grid(some)}
      ${total > some.length ? `<button type="button" class="btn ghost ph-more" data-open="photos">See all ${total} photos</button>` : ''}
    </section>`;
  }
  const wireSimple = (D) => { const el = document.getElementById('s-photos'); if (el) wire(el, preview(D)); };

  /* ---------------------------------------------------------- viewer */
  let box, set = [], at = 0;
  function build() {
    box = document.createElement('dialog');
    box.className = 'ph-view';
    box.setAttribute('aria-label', 'Photo viewer');
    box.innerHTML = `
      <div class="ph-top"><span class="ph-count mono"></span><button type="button" class="ph-close" aria-label="Close">×</button></div>
      <button type="button" class="ph-nav prev" aria-label="Previous photo">‹</button>
      <img alt="" draggable="false" />
      <button type="button" class="ph-nav next" aria-label="Next photo">›</button>
      <p class="ph-cap" aria-live="polite"></p>`;
    document.body.append(box);
    const q = (s) => box.querySelector(s);
    q('.ph-close').addEventListener('click', () => box.close());
    q('.prev').addEventListener('click', () => go(-1));
    q('.next').addEventListener('click', () => go(1));
    box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      if (e.key === 'Escape') e.stopPropagation(); // close the photo, not the window behind it
    });
    let from = null;
    box.addEventListener('touchstart', (e) => { from = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
    box.addEventListener('touchend', (e) => {
      if (!from) return;
      const dx = e.changedTouches[0].clientX - from.x, dy = e.changedTouches[0].clientY - from.y;
      from = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1);
    });
    box.addEventListener('close', () => { box.querySelector('img').removeAttribute('src'); });
  }
  function go(step) {
    at = (at + step + set.length) % set.length;
    const p = set[at];
    const img = box.querySelector('img');
    img.src = safeUrl(p.src);
    img.alt = alt(p);
    box.querySelector('.ph-count').textContent = `${at + 1} / ${set.length}`;
    box.querySelector('.ph-cap').innerHTML = `${p.title ? `<b>${esc(p.title)}</b>` : ''}${where(p) ? `<span>${esc(where(p))}</span>` : ''}`;
    if (set.length > 1) [1, -1].forEach((d) => { new Image().src = safeUrl(set[(at + d + set.length) % set.length].src); });
  }
  function show(photos, i) {
    if (!box) build();
    set = photos; at = i;
    box.classList.toggle('single', set.length < 2);
    go(0);
    box.showModal();
  }

  return { app, simple, wireSimple, ready };
})();
