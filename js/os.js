/* ==========================================================================
   Richmond Agyenim-Boateng · a desk that notices you
   One page, drawn from content.json:
   - A night skyline that lights up around the visitor, with a field of listening dots on top
   - Desktop icons and a dock that open windows (drag, focus, minimise, maximise)
   - Apps: About, Projects (+ one window per project), Experience, Skills,
     How I work, Chess (play the desk), Terminal, Contact, Résumé
   - Simple view: the same content as one plain, scrolling page
   On phones the desk becomes a home screen and windows open full screen.
   ========================================================================== */

(() => {
  const { esc, rich, safeUrl, isExternal, GLYPH, NAME, VS, media, wireVideos } = window.PF;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(max-width: 819px)');
  const lines = (s) => String(s || '').split('\n').map((t) => t.trim()).filter(Boolean);
  const cells = (line) => line.split('|').map((t) => t.trim());
  const paras = (s) => String(s || '').split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);
  const ext = (url) => (isExternal(url) ? ' target="_blank" rel="noopener"' : '');
  const bornAt = Date.now();

  let D = null;        // content.json
  let CV = '';         // résumé URL
  let sensorCm = null; // last reading from the wallpaper

  fetch('content.json', { cache: 'no-store' })
    .then((r) => r.json())
    .then((data) => {
      D = data;
      CV = safeUrl(((data.contact.links || []).find((l) => /^cv$|résumé|resume/i.test(l.label)) || {}).url || '');
      paint();
      sensor();
      clock();
      boot(() => {
        if (!route() && !phone.matches) open('about');
      });
    })
    .catch((err) => {
      console.error(err);
      $('#desk').insertAdjacentHTML('beforeend', '<p class="load-error">Could not load content.json.</p>');
    });

  /* ============================================================ icons */
  const ICON = {
    doc: '<svg viewBox="0 0 64 64" aria-hidden="true"><path class="i-paper" d="M16 6h22l12 12v38a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z"/><path class="i-fold" d="M38 6v9a3 3 0 0 0 3 3h9"/><path class="i-lines" d="M21 28h22M21 35h22M21 42h16"/></svg>',
    folder: '<svg viewBox="0 0 64 64" aria-hidden="true"><path class="i-folder-back" d="M6 16a4 4 0 0 1 4-4h14l5 5h25a4 4 0 0 1 4 4v29a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4z"/><path class="i-folder" d="M6 24a4 4 0 0 1 4-4h44a4 4 0 0 1 4 4v26a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4z"/><circle class="i-glow" cx="32" cy="37" r="4"/></svg>',
    pdf: '<svg viewBox="0 0 64 64" aria-hidden="true"><path class="i-paper" d="M16 6h22l12 12v38a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z"/><path class="i-fold" d="M38 6v9a3 3 0 0 0 3 3h9"/><rect class="i-pdf" x="9" y="34" width="30" height="14" rx="3"/><text x="24" y="44.5" class="i-pdf-t">PDF</text></svg>',
    mail: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect class="i-tile i-blue" x="4" y="4" width="56" height="56" rx="14"/><rect class="i-white" x="14" y="20" width="36" height="25" rx="4"/><path class="i-env" d="m16 23 16 12 16-12"/></svg>',
    photos: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect class="i-tile i-dusk" x="4" y="4" width="56" height="56" rx="14"/><rect class="i-white" x="12" y="15" width="40" height="34" rx="4"/><rect class="i-sky" x="15.5" y="18.5" width="33" height="27" rx="2"/><circle class="i-glow" cx="40" cy="26.5" r="4"/><path class="i-hill" d="M15.5 41 25 29.5 33 38.5 37.5 34 48.5 43.5A2 2 0 0 1 46.5 45.5H17.5A2 2 0 0 1 15.5 43.5z"/></svg>',
    board: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect class="i-tile i-sand" x="4" y="4" width="56" height="56" rx="14"/><path class="i-sq" d="M4 18a14 14 0 0 1 14-14h14v28H4zM32 32h28v14a14 14 0 0 1-14 14H32z"/><text x="32" y="44" class="i-piece">♞︎</text></svg>',
    term: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect class="i-tile i-ink" x="4" y="4" width="56" height="56" rx="14"/><path class="i-prompt" d="m17 24 9 8-9 8"/><path class="i-cursor" d="M30 41h15"/></svg>',
    simple: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect class="i-tile i-green" x="4" y="4" width="56" height="56" rx="14"/><rect class="i-white" x="17" y="14" width="30" height="36" rx="3"/><path class="i-lines-d" d="M22 23h20M22 30h20M22 37h13"/></svg>',
    sensor: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect class="i-tile i-night" x="4" y="4" width="56" height="56" rx="14"/><circle class="i-ring" cx="32" cy="32" r="18"/><circle class="i-ring2" cx="32" cy="32" r="11"/><circle class="i-glow" cx="32" cy="32" r="5"/></svg>',
  };

  /* ============================================================= apps */
  // Every window the desk can open. `w`/`h` are the desktop size.
  const APPS = {
    about:      { title: 'About Me.txt', icon: 'doc', w: 600, h: 560, render: aboutApp },
    projects:   { title: 'Projects', icon: 'folder', w: 900, h: 640, render: projectsApp },
    capstone:   { title: 'Capstone', icon: 'folder', w: 720, h: 660, render: capstoneApp },
    photos:     { title: 'Photos', icon: 'photos', w: 940, h: 660, render: (body) => window.PHOTOS.app(body, D) },
    experience: { title: 'Experience', icon: 'folder', w: 640, h: 560, render: experienceApp },
    skills:     { title: 'Skills.txt', icon: 'doc', w: 560, h: 480, render: skillsApp },
    process:    { title: 'How I work.txt', icon: 'doc', w: 640, h: 600, render: processApp },
    board:      { title: 'Chess', icon: 'board', w: 820, h: 660, render: boardApp },
    terminal:   { title: 'Terminal', icon: 'term', w: 660, h: 420, render: terminalApp },
    contact:    { title: 'Say hello', icon: 'mail', w: 540, h: 470, render: contactApp },
    resume:     { title: 'Résumé.pdf', icon: 'pdf', w: 760, h: 820, render: resumeApp },
  };
  const DESK_ICONS = [['about', 'About Me.txt'], ['projects', 'Projects'], ['capstone', 'Capstone'], ['photos', 'Photos'], ['experience', 'Experience'], ['skills', 'Skills.txt'], ['process', 'How I work.txt'], ['resume', 'Résumé.pdf'], ['contact', 'Say hello'], ['board', 'Chess'], ['terminal', 'Terminal'], ['simple', 'Simple view']];
  const DOCK = [['contact', 'Say hello'], ['resume', 'Résumé'], ['photos', 'Photos'], ['board', 'Chess'], ['terminal', 'Terminal'], ['projects', 'Projects'], 'sep', ['simple', 'Simple view']];
  const iconFor = (id) => (id === 'simple' ? ICON.simple : ICON[(APPS[id] || {}).icon] || ICON.doc);

  /* ============================================================ paint */
  function paint() {
    const { site, contact } = D;
    const about = D.about || {};
    document.title = site.title || `${site.firstName} ${site.lastName}`;
    $('meta[name="description"]').setAttribute('content', site.description || '');

    $('#mb-name').textContent = site.firstName;
    $('#mb-mail').href = `mailto:${contact.email}`;
    const link = (re) => (contact.links || []).find((l) => re.test(l.label));
    const gh = link(/github/i), li = link(/linkedin/i);
    if (gh) $('#mb-github').href = safeUrl(gh.url); else $('#mb-github').hidden = true;
    if (li) $('#mb-linkedin').href = safeUrl(li.url); else $('#mb-linkedin').hidden = true;

    $('#hello-roles').textContent = [...(site.roles || []), site.places].filter(Boolean).join(' · ');
    $('#hello-name').innerHTML = `${esc(site.firstName)}<br />${esc(site.lastName)}`;
    $('#hello-line').innerHTML = rich(site.headline || site.quote || '');

    const exploring = lines(about.exploring);
    if (exploring.length) {
      $('#sticky').hidden = false;
      $('#sticky-title').textContent = about.exploringTitle || 'Now exploring';
      $('#sticky-list').innerHTML = exploring.map((q) => `<li>${esc(q)}</li>`).join('');
    }

    // Photos stays off the live site until there is something in it.
    if (!window.PHOTOS.ready(D)) {
      [DESK_ICONS, DOCK].forEach((list) => list.splice(list.findIndex((x) => x[0] === 'photos'), 1));
      delete APPS.photos;
    }
    $('#icons').innerHTML = DESK_ICONS.map(([id, label]) => `
      <li><button class="icon" type="button" data-open="${id}">${iconFor(id)}<span>${esc(label)}</span></button></li>`).join('');
    $('#dock').innerHTML = DOCK.map((d) => (d === 'sep' ? '<span class="dock-sep" aria-hidden="true"></span>' : `
      <button class="dock-item" type="button" data-open="${d[0]}" aria-label="Open ${esc(d[1])}">${iconFor(d[0])}<span class="dock-tip">${esc(d[1])}</span><i class="dock-dot" aria-hidden="true"></i></button>`)).join('');
    $('#simple-cv').href = CV || '#';
  }

  /* ==================================================== icon dragging */
  // Desktop icons can be dragged around like on a Mac. Positions are not
  // saved, so every refresh puts the desk back in order. A drag never opens.
  let dragMoved = false;
  const clearSelection = () => document.querySelectorAll('.icons .icon.selected').forEach((i) => i.classList.toggle('selected', false));
  document.addEventListener('pointerdown', (e) => {
    const icon = e.target.closest('.icons .icon');
    if (!icon) { clearSelection(); return; }
    if (e.button !== 0 || e.pointerType === 'touch' || matchMedia('(max-width: 819px)').matches) return;
    const desk = document.querySelector('.desk').getBoundingClientRect();
    const start = { x: e.clientX, y: e.clientY, dx: +icon.dataset.dx || 0, dy: +icon.dataset.dy || 0 };
    const r0 = icon.getBoundingClientRect();
    const home = { left: r0.left - start.dx, top: r0.top - start.dy };
    let moved = false;
    const move = (ev) => {
      if (!moved && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 5) return;
      if (!moved) { moved = true; clearSelection(); icon.classList.add('selected', 'dragging'); }
      let dx = start.dx + ev.clientX - start.x;
      let dy = start.dy + ev.clientY - start.y;
      // keep the icon on the desk, above the dock
      dx = Math.min(Math.max(dx, desk.left - home.left), desk.right - r0.width - home.left);
      dy = Math.min(Math.max(dy, desk.top - home.top), desk.bottom - r0.height - 90 - home.top);
      icon.dataset.dx = dx; icon.dataset.dy = dy;
      icon.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      icon.classList.toggle('dragging', false);
      if (moved) { dragMoved = true; setTimeout(() => { dragMoved = false; }, 0); }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  });
  // swallow the click that ends a drag so the icon does not open
  document.addEventListener('click', (e) => {
    if (dragMoved && e.target.closest('.icons .icon')) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);

  /* ========================================================= windows */
  const wins = new Map(); // id -> { el, title }
  let z = 10;
  let cascade = 0;

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-open]');
    if (t) { e.preventDefault(); open(t.dataset.open); return; }
    if (e.target.closest('[data-close-simple]')) closeSimple();
    const to = e.target.closest('[data-scroll-to]');
    if (to) { const el = document.getElementById(to.dataset.scrollTo); if (el) el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }); }
  });

  function open(id) {
    if (id === 'simple') return openSimple();
    if (wins.has(id)) { const w = wins.get(id); w.el.hidden = false; focus(id); return; }
    let app = APPS[id];
    let project = null;
    if (!app && id.startsWith('p/')) {
      project = D.projects.find((p) => p.id === id.slice(2));
      if (!project) return;
      app = { title: project.title, icon: 'doc', w: 860, h: 700, render: (body) => projectApp(body, project) };
    }
    if (!app) return;

    const desk = $('#desk').getBoundingClientRect();
    const w = Math.min(app.w, desk.width - 32), h = Math.min(app.h, desk.height - 110);
    // open beside the name on the left and clear of the icons on the right, then cascade
    const x = Math.max(16, Math.min(desk.width - w - 16, desk.width - w - 230 - (cascade % 6) * 34));
    const y = Math.max(12, Math.min(desk.height - h - 90, 28 + (cascade % 6) * 30));
    cascade++;

    const el = document.createElement('section');
    el.className = 'win opening';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', app.title);
    el.dataset.id = id;
    el.dataset.layer = document.body.classList.contains('simple-on') ? 'simple' : 'desk';
    if (!phone.matches) Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    el.innerHTML = `
      <header class="win-bar">
        <div class="lights">
          <button type="button" class="light close" aria-label="Close ${esc(app.title)}"></button>
          <button type="button" class="light min" aria-label="Minimise ${esc(app.title)}"></button>
          <button type="button" class="light max" aria-label="Maximise ${esc(app.title)}"></button>
        </div>
        <button type="button" class="win-back" aria-label="Close ${esc(app.title)}">‹ Back</button>
        <h2 class="win-title">${esc(app.title)}</h2>
      </header>
      <div class="win-body"></div>`;
    $('#windows').append(el);
    wins.set(id, { el, title: app.title });
    app.render($('.win-body', el), id);
    wireWindow(el, id);
    focus(id);
    requestAnimationFrame(() => el.classList.remove('opening'));
    setHash(id);
    syncDock();
  }

  function close(id) {
    const w = wins.get(id);
    if (!w) return;
    w.el.classList.add('closing');
    wins.delete(id);
    setTimeout(() => w.el.remove(), reduceMotion ? 0 : 160);
    const top = topWindow();
    if (top) focus(top); else { $('#mb-app').textContent = 'Desk'; setHash(''); }
    syncDock();
  }

  function focus(id) {
    const w = wins.get(id);
    if (!w) return;
    $$('.win').forEach((el) => el.classList.toggle('focused', el === w.el));
    w.el.style.zIndex = ++z;
    $('#mb-app').textContent = w.title;
    setHash(id);
  }

  // While Simple view is open, only windows opened from it count.
  const topWindow = () => [...wins.entries()]
    .filter(([, w]) => !w.el.hidden && (!document.body.classList.contains('simple-on') || w.el.dataset.layer === 'simple'))
    .sort((a, b) => (+b[1].el.style.zIndex || 0) - (+a[1].el.style.zIndex || 0)).map(([id]) => id)[0];

  function syncDock() {
    $$('.dock-item').forEach((b) => b.classList.toggle('open', wins.has(b.dataset.open)));
  }

  function wireWindow(el, id) {
    el.addEventListener('pointerdown', () => focus(id));
    $('.light.close', el).addEventListener('click', () => close(id));
    $('.win-back', el).addEventListener('click', () => close(id));
    $('.light.min', el).addEventListener('click', (e) => {
      e.stopPropagation();
      el.hidden = true;
      const top = topWindow();
      if (top) focus(top); else { $('#mb-app').textContent = 'Desk'; setHash(''); }
    });
    $('.light.max', el).addEventListener('click', () => el.classList.toggle('max'));
    const bar = $('.win-bar', el);
    bar.addEventListener('dblclick', (e) => { if (!e.target.closest('button')) el.classList.toggle('max'); });

    // drag by the title bar
    bar.addEventListener('pointerdown', (e) => {
      if (phone.matches || e.button !== 0 || e.target.closest('button') || el.classList.contains('max')) return;
      const desk = $('#desk').getBoundingClientRect();
      const sx = e.clientX, sy = e.clientY, ox = el.offsetLeft, oy = el.offsetTop;
      bar.setPointerCapture(e.pointerId);
      el.classList.add('dragging');
      const move = (ev) => {
        el.style.left = `${Math.max(-el.offsetWidth + 120, Math.min(desk.width - 120, ox + ev.clientX - sx))}px`;
        el.style.top = `${Math.max(0, Math.min(desk.height - 60, oy + ev.clientY - sy))}px`;
      };
      const up = () => { el.classList.remove('dragging'); bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); };
      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', up);
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if ($('#lightbox').open) return;
    const top = topWindow();
    if (top) close(top);
    else if (!$('#simple').hidden) closeSimple();
  });

  /* ---------------------------------------------------------- routing */
  // #about, #projects, #p/disco-house, #simple … open straight away.
  function route() {
    // the capstone used to be called Listening Vessels; keep old links working
    const h = decodeURIComponent(location.hash.slice(1)).replace('listening-vessels', 'parabolic-conversations');
    if (!h) return false;
    if (h === 'simple' || APPS[h] || (h.startsWith('p/') && D.projects.some((p) => p.id === h.slice(2)))) { open(h); return true; }
    const p = D.projects.find((x) => x.id === h); // old links: #disco-house
    if (p) { open(`p/${p.id}`); return true; }
    return false;
  }
  function setHash(id) {
    const url = id ? `#${id}` : location.pathname + location.search;
    try { history.replaceState(null, '', url); } catch (e) {}
  }

  /* =========================================================== about */
  function aboutApp(body) {
    const { site, contact } = D;
    const about = D.about || {};
    const study = lines(D.experience).map(cells).find(([, role]) => /^b\.?a\.?|^b\.?s\.?|degree|bachelor/i.test(role || ''));
    const initials = `${site.firstName[0] || ''}${(site.lastName || '')[0] || ''}`;
    body.innerHTML = `
      <div class="pad about">
        <div class="about-head">
          <span class="avatar"><b aria-hidden="true">${esc(initials)}</b><img src="${esc(about.photo || 'assets/richmond.jpg')}" alt="Portrait of ${esc(site.firstName)}" onerror="this.remove()" /></span>
          <div>
            <h3 class="about-name">${esc(site.firstName)} ${esc(site.lastName)}</h3>
            <p class="muted">${esc((site.roles || []).join(' · '))}</p>
            <p class="muted small">${esc(site.places || '')}</p>
          </div>
        </div>
        <p class="about-line">${rich(site.headline || '')}</p>
        ${paras(about.text).map((t) => `<p>${rich(t)}</p>`).join('')}
        <dl class="facts">
          ${study ? `<div><dt>Studying</dt><dd>${esc(study[1])}, ${esc(study[2])}</dd></div>` : ''}
          ${(site.disciplines || []).length ? `<div><dt>I work in</dt><dd>${site.disciplines.map(esc).join(' · ')}</dd></div>` : ''}
          <div><dt>Open to</dt><dd>${esc(contact.text || '')}</dd></div>
        </dl>
        <div class="row-btns">
          <button class="btn" type="button" data-open="projects">Projects</button>
          <button class="btn ghost" type="button" data-open="experience">Experience</button>
          ${APPS.photos ? '<button class="btn ghost" type="button" data-open="photos">Photos</button>' : ''}
          <button class="btn ghost" type="button" data-open="resume">Résumé</button>
          <button class="btn ghost" type="button" data-open="contact">Say hello</button>
        </div>
        <p class="tip mono">Tip: try the Terminal, or play a game of Chess against the desk.</p>
      </div>`;
  }

  /* ======================================================== capstone */
  // Shared by the Capstone folder and Simple view.
  function capstoneHTML() {
    const c = D.capstone;
    const out = (url, label, cls = 'btn ghost') => `<a class="${cls}" href="${esc(safeUrl(url))}" target="_blank" rel="noopener">${esc(label)} ↗</a>`;
    return `
      <p class="card-meta mono">${esc(c.status || '')}</p>
      <h3 class="case-title small">${esc(c.title)}</h3>
      <div class="row-btns cap-btns">
        ${out(c.blog, 'Read my capstone blog', 'btn')}
        <button class="btn ghost" type="button" data-open="p/${esc(c.project)}">See the documentation</button>
      </div>
      <h4 class="kicker">Concept</h4>
      ${paras(c.concept).map((t) => `<p>${rich(t)}</p>`).join('')}
      ${(c.photos || []).length ? `<h4 class="kicker">Documentation</h4><div class="doc cap-doc">${window.DOC.blocks({ doc: { blocks: [{ type: 'gallery', data: { images: c.photos } }] } })}</div>` : ''}
      <h4 class="kicker">How it developed</h4>
      <ol class="steps">
        ${(c.steps || []).map((st, n) => `
          <li>
            <span class="step-n mono">0${n + 1}</span>
            <div><h4>${esc(st.title)}</h4><p>${rich(st.text)}</p>${st.url ? out(st.url, 'Blog post', 'link') : ''}</div>
          </li>`).join('')}
      </ol>
      <h4 class="kicker">Research</h4>
      <p>${rich(c.research || '')}</p>
      ${c.researchUrl ? `<p>${out(c.researchUrl, 'My research question and sources', 'link')}</p>` : ''}`;
  }
  function capstoneApp(body) { body.innerHTML = `<div class="pad txt">${capstoneHTML()}</div>`; window.DOC.wire(body, lightbox); }

  /* ======================================================== projects */
  function thumb(p) {
    const m = p.media || {};
    return m.image
      ? `<img src="${esc(safeUrl(m.image))}" alt="" loading="lazy" />`
      : (window.ART[m.art] || window.ART.board).svg;
  }

  function projectsApp(body) {
    const { projects, categories } = D;
    body.innerHTML = `
      <div class="pad">
        <p class="hint mono">Click a project to read more about it.</p>
        <div class="chips" role="group" aria-label="Filter projects">
          ${[{ id: 'all', label: 'All' }, ...categories].map((c, i) => `<button type="button" class="chip${i ? '' : ' on'}" data-filter="${esc(c.id)}" aria-pressed="${!i}">${esc(c.label)}</button>`).join('')}
        </div>
        <ul class="cards">
          ${projects.map((p) => `
            <li data-cat="${esc((p.categories || []).join(' '))}">
              <button type="button" class="card" data-open="p/${esc(p.id)}">
                <span class="card-media${p.media && p.media.image ? ' photo' : ''}">${thumb(p)}${p.featured ? '<em class="badge">Featured</em>' : ''}</span>
                <span class="card-body">
                  <span class="card-meta mono">${esc(p.meta || '')}</span>
                  <b class="card-title">${esc(p.title)}</b>
                  <span class="card-pitch">${rich(p.pitch || '')}</span>
                </span>
              </button>
            </li>`).join('')}
        </ul>
      </div>`;
    const chips = $$('.chip', body);
    chips.forEach((chip) => chip.addEventListener('click', () => {
      chips.forEach((c) => { c.classList.toggle('on', c === chip); c.setAttribute('aria-pressed', c === chip); });
      const f = chip.dataset.filter;
      $$('.cards > li', body).forEach((li) => { li.hidden = f !== 'all' && !li.dataset.cat.split(' ').includes(f); });
    }));
  }

  function projectApp(body, p) {
    const { categories, projects } = D;
    const i = projects.indexOf(p);
    const prev = projects[(i - 1 + projects.length) % projects.length];
    const next = projects[(i + 1) % projects.length];
    const cats = (p.categories || []).map((c) => (categories.find((x) => x.id === c) || {}).label).filter(Boolean);
    const how = (p.how || []).filter(Boolean);
    const doc = window.DOC.blocks(p);
    body.innerHTML = `
      <article class="pad case">
        <p class="card-meta mono">${esc(p.meta || '')}</p>
        <h3 class="case-title">${esc(p.title)}</h3>
        <p class="case-pitch">${rich(p.pitch || '')}</p>
        <div class="case-media">${media(p)}</div>
        <dl class="case-facts">
          ${cats.length ? `<div><dt>Category</dt><dd>${cats.map(esc).join(', ')}</dd></div>` : ''}
          ${(p.tools || []).length ? `<div><dt>Tools</dt><dd><ul class="tags">${p.tools.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></dd></div>` : ''}
          ${(p.links || []).length ? `<div><dt>Links</dt><dd class="links">${p.links.map((l) => `<a href="${esc(safeUrl(l.url))}"${ext(l.url)}>${esc(l.label)} ↗</a>`).join('')}</dd></div>` : ''}
        </dl>
        <div class="doc">
          ${how.length ? `<section class="doc-summary">${p.howTitle ? `<h4 class="kicker">${esc(p.howTitle)}</h4>` : ''}${how.map((t) => `<p>${rich(t)}</p>`).join('')}</section>` : ''}
          ${doc ? `<div class="doc-blocks">${doc}</div>` : ''}
        </div>
        <nav class="case-nav" aria-label="More projects">
          <button type="button" data-open="p/${esc(prev.id)}"><span class="mono">← Previous</span><b>${esc(prev.title)}</b></button>
          <button type="button" data-open="p/${esc(next.id)}" class="next"><span class="mono">Next →</span><b>${esc(next.title)}</b></button>
        </nav>
      </article>`;
    wireVideos(body);
    window.DOC.wire(body, lightbox);
  }

  /* ====================================================== experience */
  function experienceApp(body) {
    const exp = lines(D.experience).map(cells);
    body.innerHTML = `
      <div class="pad">
        <ol class="timeline">
          ${exp.map(([when, role, org, line]) => `
            <li>
              <p class="when mono">${esc(when)}</p>
              <h4>${esc(role)}</h4>
              ${org ? `<p class="org">${esc(org)}</p>` : ''}
              ${line ? `<p>${rich(line)}</p>` : ''}
            </li>`).join('')}
        </ol>
        <div class="row-btns"><button class="btn" type="button" data-open="resume">Open my résumé</button>${APPS.photos ? '<button class="btn ghost" type="button" data-open="photos">See my photos</button>' : ''}</div>
      </div>`;
  }

  /* ========================================================== skills */
  function skillsApp(body) {
    const groups = lines(D.skills).map(cells);
    body.innerHTML = `
      <div class="pad txt">
        ${groups.map(([g, list]) => `
          <section>
            <h4 class="kicker">${esc(g)}</h4>
            <ul class="tags big">${String(list || '').split(',').map((s) => s.trim()).filter(Boolean).map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
          </section>`).join('')}
      </div>`;
  }

  /* ========================================================= process */
  function processApp(body) {
    const proc = D.process || {};
    const steps = lines(proc.steps).map(cells);
    body.innerHTML = `
      <div class="pad txt">
        <h3 class="case-title small">${esc(proc.title || 'How I work')}</h3>
        <p class="lede">${rich(proc.lede || '')}</p>
        <ol class="steps">
          ${steps.map(([t, d, eg], n) => `
            <li>
              <span class="step-n mono">0${n + 1}</span>
              <div><h4>${esc(t)}</h4><p>${rich(d || '')}</p>${eg ? `<p class="eg">${rich(eg)}</p>` : ''}</div>
            </li>`).join('')}
        </ol>
      </div>`;
  }

  /* ========================================================= contact */
  function contactApp(body) {
    const { contact } = D;
    body.innerHTML = `
      <div class="mail">
        <div class="mail-row"><span>To</span><b>${esc(contact.email)}</b><button type="button" class="link copy-mail">Copy</button></div>
        <div class="mail-row"><span>Subject</span><input id="mail-subject" value="Hello from your portfolio" aria-label="Subject" /></div>
        <div class="pad">
          <h3 class="case-title small">${esc(contact.title || 'Say hello.')}</h3>
          <p>${esc(contact.text || '')}</p>
          <div class="row-btns">
            <a class="btn" id="mail-go" href="#">Write an email</a>
            ${(contact.links || []).map((l) => `<a class="btn ghost" href="${esc(safeUrl(l.url))}"${ext(l.url) || ' target="_blank" rel="noopener"'}>${esc(l.label)} ↗</a>`).join('')}
          </div>
        </div>
      </div>`;
    const go = $('#mail-go', body);
    const sync = () => { go.href = `mailto:${contact.email}?subject=${encodeURIComponent($('#mail-subject', body).value)}`; };
    $('#mail-subject', body).addEventListener('input', sync);
    sync();
    $('.copy-mail', body).addEventListener('click', async (e) => {
      try { await navigator.clipboard.writeText(contact.email); e.target.textContent = 'Copied'; }
      catch { e.target.textContent = 'Press ⌘C'; }
      setTimeout(() => { e.target.textContent = 'Copy'; }, 1600);
    });
  }

  /* ========================================================== résumé */
  function resumeApp(body) {
    body.classList.add('flush');
    body.innerHTML = `
      <div class="pdf-bar">
        <span class="muted small">${esc(D.site.firstName)} ${esc(D.site.lastName)} · Résumé</span>
        <a class="btn small" href="${esc(CV)}" target="_blank" rel="noopener">Open full size ↗</a>
        <a class="btn small ghost" href="${esc(CV)}" download>Download</a>
      </div>
      ${phone.matches
        ? `<div class="pad pdf-phone">${ICON.pdf}<p>Phones open PDFs best on their own.</p><a class="btn" href="${esc(CV)}" target="_blank" rel="noopener">Open my résumé</a></div>`
        : `<iframe class="pdf" src="${esc(CV)}#view=FitH" title="Résumé"></iframe>`}`;
  }

  /* =========================================================== board */
  // Every project with a piece sits on its square. Click a piece to read about
  // its project and see where it could move; click a dot to move it there.
  function boardApp(body) {
    // A small, complete chess game: you play white against an engine that
    // searches a few moves ahead. Castling, en passant and promotion included.
    const G = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' };
    const NAMES = { K: 'King', Q: 'Queen', R: 'Rook', B: 'Bishop', N: 'Knight', P: 'Pawn' };
    const VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
    // centre-loving bonus for knights/bishops/pawns, from white's side
    const CENTER = [0, 1, 2, 3, 3, 2, 1, 0];
    const LEVELS = [['Easy', 1], ['Normal', 2], ['Hard', 3]];

    body.innerHTML = `
      <div class="board-app">
        <div class="board-wrap">
          <div class="captured mono" data-side="b"></div>
          <div class="chess" role="grid" aria-label="Chess board"></div>
          <div class="files mono" aria-hidden="true">${'abcdefgh'.split('').map((f) => `<span>${f}</span>`).join('')}</div>
          <div class="captured mono" data-side="w"></div>
        </div>
        <aside class="board-panel">
          <h3 class="case-title small">Play me at chess.</h3>
          <p class="muted">You're white. The engine on this desk plays black, and it thinks a few moves ahead.</p>
          <p class="chess-status" aria-live="polite"></p>
          <div class="seg" role="radiogroup" aria-label="Difficulty">${LEVELS.map(([l, d]) => `<button type="button" role="radio" data-depth="${d}">${l}</button>`).join('')}</div>
          <div class="row-btns"><button type="button" class="btn small" data-act="new">New game</button><button type="button" class="btn ghost small" data-act="undo">Undo</button></div>
          <ol class="chess-log mono"></ol>
        </aside>
      </div>`;
    const grid = $('.chess', body), status = $('.chess-status', body), logEl = $('.chess-log', body);
    const color = (p) => (p ? (p === p.toUpperCase() ? 'w' : 'b') : null);
    const sqName = (i) => 'abcdefgh'[i % 8] + (Math.floor(i / 8) + 1);

    function start() {
      const back = 'RNBQKBNR';
      const b = new Array(64).fill(null);
      for (let f = 0; f < 8; f++) { b[f] = back[f]; b[8 + f] = 'P'; b[48 + f] = 'p'; b[56 + f] = back[f].toLowerCase(); }
      return { b, turn: 'w', castle: { K: true, Q: true, k: true, q: true }, ep: -1 };
    }

    function attacked(b, sq, by) {
      const f = sq % 8, r = Math.floor(sq / 8);
      const at = (ff, rr) => (ff >= 0 && ff < 8 && rr >= 0 && rr < 8 ? b[rr * 8 + ff] : undefined);
      const is = (p, t) => p && color(p) === by && p.toUpperCase() === t;
      const pr = by === 'w' ? r - 1 : r + 1;
      if (is(at(f - 1, pr), 'P') || is(at(f + 1, pr), 'P')) return true;
      for (const [a, c] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) if (is(at(f + a, r + c), 'N')) return true;
      for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) if ((a || c) && is(at(f + a, r + c), 'K')) return true;
      const rays = (dirs, types) => dirs.some(([a, c]) => {
        for (let k = 1; k < 8; k++) { const p = at(f + a * k, r + c * k); if (p === undefined) return false; if (p) return color(p) === by && types.includes(p.toUpperCase()); }
        return false;
      });
      return rays([[1, 0], [-1, 0], [0, 1], [0, -1]], 'RQ') || rays([[1, 1], [1, -1], [-1, 1], [-1, -1]], 'BQ');
    }

    function pseudo(s) {
      const out = [], b = s.b, me = s.turn, them = me === 'w' ? 'b' : 'w';
      for (let i = 0; i < 64; i++) {
        const p = b[i]; if (!p || color(p) !== me) continue;
        const t = p.toUpperCase(), f = i % 8, r = Math.floor(i / 8);
        const add = (to, extra) => out.push(Object.assign({ from: i, to, piece: p, cap: b[to] }, extra));
        const step = (a, c) => { const ff = f + a, rr = r + c; if (ff < 0 || ff > 7 || rr < 0 || rr > 7) return null; return rr * 8 + ff; };
        if (t === 'P') {
          const dir = me === 'w' ? 1 : -1, startR = me === 'w' ? 1 : 6, lastR = me === 'w' ? 7 : 0;
          const one = step(0, dir);
          if (one !== null && !b[one]) {
            add(one, Math.floor(one / 8) === lastR ? { promo: me === 'w' ? 'Q' : 'q' } : {});
            const two = step(0, 2 * dir);
            if (r === startR && !b[two]) add(two, { double: true });
          }
          for (const a of [-1, 1]) {
            const to = step(a, dir); if (to === null) continue;
            if (b[to] && color(b[to]) === them) add(to, Math.floor(to / 8) === lastR ? { promo: me === 'w' ? 'Q' : 'q' } : {});
            else if (to === s.ep) add(to, { epCap: to - 8 * dir, cap: b[to - 8 * dir] });
          }
        } else if (t === 'N' || t === 'K') {
          const d = t === 'N' ? [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
          for (const [a, c] of d) { const to = step(a, c); if (to !== null && color(b[to]) !== me) add(to); }
          if (t === 'K') {
            const home = me === 'w' ? 4 : 60, k = me === 'w' ? 'K' : 'k', q = me === 'w' ? 'Q' : 'q';
            if (i === home && !attacked(b, i, them)) {
              if (s.castle[k] && !b[i + 1] && !b[i + 2] && b[i + 3] === (me === 'w' ? 'R' : 'r') && !attacked(b, i + 1, them) && !attacked(b, i + 2, them)) add(i + 2, { castle: 'k' });
              if (s.castle[q] && !b[i - 1] && !b[i - 2] && !b[i - 3] && b[i - 4] === (me === 'w' ? 'R' : 'r') && !attacked(b, i - 1, them) && !attacked(b, i - 2, them)) add(i - 2, { castle: 'q' });
            }
          }
        } else {
          const d = [];
          if (t !== 'B') d.push([1, 0], [-1, 0], [0, 1], [0, -1]);
          if (t !== 'R') d.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
          for (const [a, c] of d) for (let k = 1; k < 8; k++) {
            const to = step(a * k, c * k); if (to === null) break;
            if (!b[to]) { add(to); continue; }
            if (color(b[to]) === them) add(to);
            break;
          }
        }
      }
      return out;
    }

    function play(s, m) {
      const b = s.b.slice(), castle = Object.assign({}, s.castle);
      b[m.to] = m.promo || m.piece; b[m.from] = null;
      if (m.epCap !== undefined) b[m.epCap] = null;
      if (m.castle === 'k') { b[m.to - 1] = b[m.to + 1]; b[m.to + 1] = null; }
      if (m.castle === 'q') { b[m.to + 1] = b[m.to - 2]; b[m.to - 2] = null; }
      if (m.piece === 'K') castle.K = castle.Q = false;
      if (m.piece === 'k') castle.k = castle.q = false;
      [[0, 'Q'], [7, 'K'], [56, 'q'], [63, 'k']].forEach(([sq, c]) => { if (m.from === sq || m.to === sq) castle[c] = false; });
      return { b, turn: s.turn === 'w' ? 'b' : 'w', castle, ep: m.double ? (m.from + m.to) / 2 : -1 };
    }

    const kingAt = (b, c) => b.indexOf(c === 'w' ? 'K' : 'k');
    const inCheck = (s) => attacked(s.b, kingAt(s.b, s.turn), s.turn === 'w' ? 'b' : 'w');
    const legal = (s) => pseudo(s).filter((m) => { const n = play(s, m); return !attacked(n.b, kingAt(n.b, s.turn), n.turn); });

    // ------------------------------------------------------------- engine
    function evaluate(b) { // from white's point of view
      let v = 0;
      for (let i = 0; i < 64; i++) {
        const p = b[i]; if (!p) continue;
        const t = p.toUpperCase(), f = i % 8, r = Math.floor(i / 8);
        let x = VAL[t];
        if (t === 'N' || t === 'B') x += (CENTER[f] + CENTER[r]) * 6;
        if (t === 'P') x += (color(p) === 'w' ? r - 1 : 6 - r) * 8 + CENTER[f] * 3;
        v += color(p) === 'w' ? x : -x;
      }
      return v;
    }
    function search(s, depth, alpha, beta) {
      const moves = legal(s);
      if (!moves.length) return inCheck(s) ? -100000 - depth : 0;
      if (depth === 0) return (s.turn === 'w' ? 1 : -1) * evaluate(s.b);
      moves.sort((a, c) => (c.cap ? VAL[c.cap.toUpperCase()] : 0) - (a.cap ? VAL[a.cap.toUpperCase()] : 0));
      for (const m of moves) {
        const v = -search(play(s, m), depth - 1, -beta, -alpha);
        if (v >= beta) return beta;
        if (v > alpha) alpha = v;
      }
      return alpha;
    }
    function best(s, depth) {
      const moves = legal(s).sort(() => Math.random() - 0.5);
      let top = null, score = -Infinity;
      for (const m of moves) {
        const v = -search(play(s, m), depth - 1, -Infinity, -score);
        if (v > score) { score = v; top = m; }
      }
      return top;
    }

    // ----------------------------------------------------------------- UI
    let state, history, sel, targets, last, thinking, depth = 2, log;
    const notation = (s, m) => {
      if (m.castle) return m.castle === 'k' ? 'O-O' : 'O-O-O';
      const t = m.piece.toUpperCase();
      return `${t === 'P' ? (m.cap ? sqName(m.from)[0] : '') : t}${m.cap ? 'x' : ''}${sqName(m.to)}${m.promo ? '=Q' : ''}`;
    };

    function reset() { state = start(); history = []; log = []; sel = null; targets = []; last = null; thinking = false; draw(); }

    function draw() {
      const moves = legal(state), check = inCheck(state), king = kingAt(state.b, state.turn);
      let html = '';
      for (let r = 7; r >= 0; r--) for (let f = 0; f < 8; f++) {
        const i = r * 8 + f, p = state.b[i], dark = (f + r) % 2 === 0;
        const cls = ['sq', dark && 'd', sel === i && 'sel', targets.includes(i) && (p ? 'cap' : 'mv'), last && (last.from === i || last.to === i) && 'last', check && i === king && 'check'].filter(Boolean).join(' ');
        html += `<button type="button" class="${cls}" data-i="${i}" aria-label="${sqName(i)}${p ? `: ${color(p) === 'w' ? 'white' : 'black'} ${NAMES[p.toUpperCase()]}` : ''}"${f === 0 ? ` data-rank="${r + 1}"` : ''}>${p ? `<span class="pc ${color(p)}">${G[p.toUpperCase()]}︎</span>` : ''}</button>`;
      }
      grid.innerHTML = html;
      // captured pieces
      const count = (c) => { const onBoard = state.b.filter((p) => p && color(p) === c).map((p) => p.toUpperCase()); const full = 'QRRBBNNPPPPPPPP'.split(''); onBoard.forEach((t) => { const k = full.indexOf(t); if (k >= 0) full.splice(k, 1); }); return full; };
      $('[data-side="b"]', body).textContent = count('w').map((t) => G[t] + '︎').join('');
      $('[data-side="w"]', body).textContent = count('b').map((t) => G[t] + '︎').join('');
      // status
      if (!moves.length) status.textContent = check ? (state.turn === 'w' ? 'Checkmate. The desk wins this one.' : 'Checkmate. You win!') : 'Stalemate. A draw.';
      else if (thinking) status.textContent = 'Thinking…';
      else status.textContent = check ? 'Check! Your move.' : 'Your move.';
      status.classList.toggle('alert', check || !moves.length);
      $$('.seg button', body).forEach((b) => b.setAttribute('aria-checked', String(+b.dataset.depth === depth)));
      logEl.innerHTML = log.reduce((acc, n, k) => (k % 2 ? acc : acc + `<li>${esc(n)}${log[k + 1] ? ` &nbsp;${esc(log[k + 1])}` : ''}</li>`), '');
      logEl.scrollTop = logEl.scrollHeight;
    }

    function commit(m) {
      history.push({ state, last, log: log.slice() });
      log.push(notation(state, m));
      state = play(state, m); last = m; sel = null; targets = [];
    }

    function engineMove() {
      if (!legal(state).length) return draw();
      thinking = true; draw();
      setTimeout(() => {
        const m = best(state, depth);
        thinking = false;
        if (m) commit(m);
        draw();
      }, 260);
    }

    grid.addEventListener('click', (e) => {
      const b = e.target.closest('.sq'); if (!b || thinking || state.turn !== 'w') return;
      const i = +b.dataset.i, p = state.b[i];
      if (sel !== null && targets.includes(i)) {
        const m = legal(state).find((x) => x.from === sel && x.to === i);
        commit(m); draw(); engineMove(); return;
      }
      if (p && color(p) === 'w') { sel = i; targets = legal(state).filter((x) => x.from === i).map((x) => x.to); }
      else { sel = null; targets = []; }
      draw();
    });
    $('[data-act="new"]', body).addEventListener('click', reset);
    $('[data-act="undo"]', body).addEventListener('click', () => {
      if (thinking) return;
      // step back to the last position where it was your turn
      let h = history.pop();
      while (h && h.state.turn !== 'w') h = history.pop();
      if (!h) return;
      state = h.state; last = h.last; log = h.log; sel = null; targets = []; draw();
    });
    $$('.seg button', body).forEach((b) => b.addEventListener('click', () => { depth = +b.dataset.depth; draw(); }));
    reset();
  }

  /* ======================================================== terminal */
  function terminalApp(body) {
    body.classList.add('flush');
    body.innerHTML = `<div class="term" role="log" aria-label="Terminal"><div class="term-out"></div>
      <form class="term-in"><label class="mono" for="term-cmd">richmond@desk ~ %</label><input id="term-cmd" class="mono" autocomplete="off" autocapitalize="off" spellcheck="false" /></form></div>`;
    const out = $('.term-out', body), input = $('#term-cmd', body), term = $('.term', body);
    const hist = [];
    let hi = 0;
    const say = (html, cls = '') => { out.insertAdjacentHTML('beforeend', `<div class="${cls}">${html}</div>`); term.scrollTop = term.scrollHeight; };
    const { site, contact, projects } = D;
    const names = { about: 'about', projects: 'projects', capstone: 'capstone', ...(APPS.photos ? { photos: 'photos', photography: 'photos' } : {}), experience: 'experience', skills: 'skills', process: 'process', board: 'board', chess: 'board', contact: 'contact', resume: 'resume', simple: 'simple' };

    const CMDS = {
      help: () => say(`commands:
  <b>whoami</b>       who made this desk
  <b>ls</b>           what's on the desk
  <b>projects</b>     list my projects
  <b>open</b> &lt;name&gt;  open a window (about, projects, capstone, ${APPS.photos ? 'photos, ' : ''}board, resume, disco-house…)
  <b>skills</b>       what I work with
  <b>contact</b>      how to reach me
  <b>sensor</b>       read the desk's proximity sensor
  <b>notice</b>       how long the desk has noticed you
  <b>theme</b>        switch light / dark
  <b>clear</b>        clean the screen`, 'pre'),
      whoami: () => say(`${esc(site.firstName)} ${esc(site.lastName)}, ${esc((site.roles || []).join(', '))}. ${esc(site.places || '')}.\n${rich(site.headline || '')}`, 'pre'),
      ls: () => say(DESK_ICONS.map(([, l]) => esc(l)).join('    '), 'pre'),
      projects: () => say(projects.map((p) => `<button type="button" class="term-link" data-open="p/${esc(p.id)}">${esc(p.id.padEnd(22, ' '))}</button> ${esc(p.pitch || '')}`).join('\n'), 'pre'),
      skills: () => say(lines(D.skills).map(cells).map(([g, l]) => `<b>${esc(g)}</b>\n  ${esc(l)}`).join('\n'), 'pre'),
      contact: () => say(`email     <a href="mailto:${esc(contact.email)}">${esc(contact.email)}</a>\n${(contact.links || []).map((l) => `${esc(l.label.toLowerCase().padEnd(10, ' '))}<a href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc(l.url)}</a>`).join('\n')}`, 'pre'),
      open: (arg) => {
        const a = (arg || '').trim().split(/\s+/)[0].toLowerCase().replace(/\.(txt|pdf)$/, '');
        const target = names[a] || (a === 'cv' ? 'resume' : '') || (projects.find((p) => p.id === a || p.title.toLowerCase() === a) ? `p/${(projects.find((p) => p.id === a || p.title.toLowerCase() === a)).id}` : '');
        if (!target) return say(`open: nothing called "${esc(arg || '')}". Try <b>ls</b> or <b>projects</b>.`, 'err');
        say(`opening ${esc(a)}…`, 'dim'); open(target);
      },
      sensor: () => say(sensorCm == null ? 'sensor: nobody nearby. Move your pointer over the desk.' : `sensor: something is ${sensorCm} cm away. Probably you.`),
      notice: () => { const s = Math.round((Date.now() - bornAt) / 1000); say(`I noticed you ${s < 60 ? `${s} seconds` : `${Math.round(s / 60)} minutes`} ago. Hello.`); },
      theme: () => { document.querySelector('.theme-toggle').click(); say('switched.', 'dim'); },
      clear: () => { out.innerHTML = ''; },
      date: () => say(new Date().toString()),
      echo: (arg) => say(esc(arg || '')),
      sudo: () => say('Nice try. This desk only listens to Richmond.', 'err'),
      hello: () => say('hello. I noticed you.'),
      exit: () => close('terminal'),
    };
    CMDS.cv = () => CMDS.open('resume');
    CMDS.resume = () => CMDS.open('resume');
    CMDS.cd = (arg) => CMDS.open(arg);

    say(`Last login: ${new Date().toDateString()} on the desk\nType <b>help</b> to see what I can do.`, 'pre dim');
    body.closest('.win') && body.closest('.win').addEventListener('click', (e) => { if (!e.target.closest('a,button,input')) input.focus(); });
    $('.term-in', body).addEventListener('submit', (e) => {
      e.preventDefault();
      const raw = input.value.trim();
      input.value = '';
      say(`<span class="ps">richmond@desk ~ %</span> ${esc(raw)}`);
      if (!raw) return;
      hist.push(raw); hi = hist.length;
      const [cmd, ...rest] = raw.split(/\s+/);
      const fn = CMDS[cmd.toLowerCase()];
      if (fn) fn(rest.join(' ')); else say(`command not found: ${esc(cmd)}. Type <b>help</b>.`, 'err');
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' && hi > 0) { input.value = hist[--hi]; e.preventDefault(); }
      if (e.key === 'ArrowDown') { hi = Math.min(hist.length, hi + 1); input.value = hist[hi] || ''; e.preventDefault(); }
      if (e.key === 'Tab') {
        e.preventDefault();
        const all = [...Object.keys(CMDS), ...Object.keys(names), ...projects.map((p) => p.id)];
        const parts = input.value.split(' '), last = parts.pop();
        const hit = all.filter((c) => c.startsWith(last));
        if (hit.length === 1) input.value = [...parts, hit[0]].join(' ') + ' ';
      }
    });
    setTimeout(() => { if (!phone.matches) input.focus(); }, 60);
  }

  /* ===================================================== simple view */
  function openSimple() {
    const { site, contact, projects } = D;
    const about = D.about || {};
    const exp = lines(D.experience).map(cells);
    const skills = lines(D.skills).map(cells);
    const rv = D.reviewer || {};
    const study = rv.study || ((exp.find(([, role]) => /^b\.?a\.?|^b\.?s\.?|degree|bachelor/i.test(role || '')) || [])[1] || '');
    const social = (contact.links || []).filter((l) => !/^cv$|résumé|resume/i.test(l.label));
    $('#simple-page').innerHTML = `
      <header class="s-head">
        <h1>${esc(site.firstName)} ${esc(site.lastName)}</h1>
        <p class="s-intro">${rich(rv.intro || site.intro || '')}</p>
        ${study ? `<p class="s-study"><span class="mono">Studying</span> ${esc(study)}</p>` : ''}
        ${rv.interests ? `<p class="s-study"><span class="mono">Interested in</span> ${esc(rv.interests)}</p>` : ''}
        ${(rv.areas || []).length ? `<ul class="s-areas" aria-label="Areas I work in">${rv.areas.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
        <div class="s-actions">
          <button type="button" class="btn" data-scroll-to="s-work">See my projects ↓</button>
          ${CV ? `<a class="btn ghost" href="${esc(CV)}" target="_blank" rel="noopener">Résumé (PDF)</a>` : ''}
          <a class="btn ghost" href="mailto:${esc(contact.email)}">Email me</a>
        </div>
        <p class="s-links">${social.map((l) => `<a href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join('')}<span class="muted">${esc(site.places || '')}</span></p>
      </header>
      <section id="s-work">
        <h2 class="kicker">Projects</h2>
        <p class="pw-hint mono">Click a project to preview it.</p>
        <div id="s-browser"></div>
      </section>
      <section id="s-capstone"><h2 class="kicker">Capstone</h2>${capstoneHTML()}</section>
      ${window.PHOTOS.simple(D)}
      <section><h2 class="kicker">About</h2>${paras(about.text).map((t) => `<p>${rich(t)}</p>`).join('')}
        <p class="s-status"><i aria-hidden="true"></i>${esc(contact.text || '')}</p>
      </section>
      <section><h2 class="kicker">Experience &amp; education</h2>
        ${exp.map(([when, role, org, line]) => `<div class="s-item"><p><b>${esc(role)}</b>${org ? ` · ${esc(org)}` : ''}</p><p class="mono muted">${esc(when)}</p>${line ? `<p>${rich(line)}</p>` : ''}</div>`).join('')}
      </section>
      <section><h2 class="kicker">Skills</h2>
        ${skills.map(([g, l]) => `<p><b>${esc(g)}:</b> ${esc(l)}</p>`).join('')}
      </section>`;
    window.ProjectBrowser($('#s-browser'), { projects, categories: D.categories || [], selected: rv.selected || [] });
    window.DOC.wire($('#s-capstone'), lightbox);
    window.PHOTOS.wireSimple(D);
    $('#simple').hidden = false;
    $('#simple').scrollTop = 0;
    document.body.classList.add('simple-on');
    $('#mb-app').textContent = 'Simple view';
    setHash('simple');
    $('[data-close-simple]').focus();
  }
  function closeSimple() {
    $('#simple').hidden = true;
    document.body.classList.remove('simple-on');
    $$('.win[data-layer="simple"]').forEach((el) => { el.dataset.layer = 'desk'; });
    const top = topWindow();
    if (top) focus(top); else { $('#mb-app').textContent = 'Desk'; setHash(''); }
  }

  /* ======================================================== lightbox */
  function lightbox(im) {
    $('#lightbox-img').src = im.src;
    $('#lightbox-img').alt = im.alt;
    $('#lightbox-cap').textContent = im.alt;
    $('#lightbox').showModal();
  }
  $('#lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox') e.target.close(); });

  /* =========================================================== clock */
  function clock() {
    const el = $('#mb-clock');
    const tick = () => {
      const d = new Date();
      el.dateTime = d.toISOString();
      el.textContent = phone.matches
        ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
        : `${d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}  ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
    };
    tick();
    setInterval(tick, 15000);
  }

  /* ============================================================ boot */
  // A short wake-up the first time someone visits in a session.
  function boot(done) {
    let seen = false;
    try { seen = sessionStorage.getItem('booted') === '1'; sessionStorage.setItem('booted', '1'); } catch (e) {}
    if (seen || reduceMotion) { done(); return; }
    const el = $('#boot');
    el.hidden = false;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      el.classList.add('gone');
      setTimeout(() => { el.hidden = true; }, 500);
      done();
    };
    setTimeout(() => { $('#boot-line').textContent = 'hello. I noticed you.'; }, 900);
    setTimeout(finish, 2000);
    el.addEventListener('click', finish);
    addEventListener('keydown', finish, { once: true });
  }

  /* ========================================================== sensor */
  // The wallpaper: a grid of dots. Near the visitor's pointer (or a slowly
  // wandering "guest" when nobody is there) dots grow and glow, and a ping
  // ripples outwards. The menu bar shows the distance, like an ultrasonic sensor.
  function sensor() {
    const canvas = $('#sensor');
    const ctx = canvas.getContext('2d');
    const cmEl = $('#mb-cm');
    let W = 0, H = 0, dpr = 1, dots = [];
    let pointer = null;
    let colors = {};
    const t0 = performance.now();
    const GAP = 26;

    function readColors() {
      const cs = getComputedStyle(document.documentElement);
      colors = { dot: cs.getPropertyValue('--dot').trim(), glow: cs.getPropertyValue('--glow-rgb').trim() };
    }

    function layout() {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dots = [];
      const cols = Math.ceil(W / GAP) + 1, rows = Math.ceil(H / GAP) + 1;
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) dots.push({ x: i * GAP + (j % 2) * (GAP / 2), y: j * GAP });
    }

    const guest = (t) => ({ x: W * (0.5 + 0.34 * Math.sin(t / 3100)), y: H * (0.5 + 0.3 * Math.sin(t / 2300 + 1.2)) });

    function frame(now) {
      const t = Math.max(0, now - t0);
      const live = !!pointer;
      const p = pointer || guest(reduceMotion ? 4000 : t);
      ctx.clearRect(0, 0, W, H);
      const reach = Math.max(180, Math.min(W, H) * (live ? 0.3 : 0.22));
      for (const d of dots) {
        const k = Math.max(0, 1 - Math.hypot(d.x - p.x, d.y - p.y) / reach);
        ctx.beginPath();
        ctx.arc(d.x, d.y, 1.2 + k * k * (live ? 4.6 : 3.2), 0, Math.PI * 2);
        ctx.fillStyle = k > 0.02 ? `rgba(${colors.glow}, ${0.22 + k * 0.78})` : colors.dot;
        ctx.fill();
      }
      if (!reduceMotion) {
        const ph = (t % 1600) / 1600;
        ctx.beginPath();
        ctx.arc(p.x, p.y, ph * reach * 1.15, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${colors.glow}, ${0.4 * (1 - ph)})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      sensorCm = live ? Math.round(Math.hypot(p.x - W / 2, p.y - H) / Math.hypot(W / 2, H) * 200) : null;
      cmEl.textContent = sensorCm == null ? 'no one nearby' : sensorCm < 60 ? `${sensorCm} cm · hello` : `${sensorCm} cm`;
      if (!reduceMotion && !document.hidden) requestAnimationFrame(frame);
    }

    // the skyline drifts with the pointer and lights up around it; glass
    // catches a highlight where the pointer crosses it
    const wall = $('#wall');
    const setPointer = (e) => {
      pointer = e.target.closest && e.target.closest('.win, .dock, .menubar, .simple') ? pointer : { x: e.clientX, y: e.clientY };
      if (wall) {
        wall.style.setProperty('--mx', e.clientX + 'px');
        wall.style.setProperty('--my', e.clientY + 'px');
        if (!reduceMotion) {
          wall.style.setProperty('--px', ((e.clientX / innerWidth) - 0.5) * 2);
          wall.style.setProperty('--py', ((e.clientY / innerHeight) - 0.5) * 2);
        }
      }
      const glass = e.target.closest && e.target.closest('.win, .dock');
      if (glass) {
        const r = glass.getBoundingClientRect();
        glass.style.setProperty('--gx', (e.clientX - r.left) + 'px');
        glass.style.setProperty('--gy', (e.clientY - r.top) + 'px');
      }
      if (reduceMotion) frame(performance.now());
    };
    // a click on the empty desk sends a sonar ping across the city
    addEventListener('click', (e) => {
      if (reduceMotion || !e.target.closest || e.target.closest('button, a, .win, .dock, .menubar, .simple, .sticky, .hello, input, dialog')) return;
      if (!e.target.closest('.desk')) return;
      ['', ' two'].forEach((cls) => {
        const ring = document.createElement('span');
        ring.className = 'sonar' + cls;
        ring.style.left = e.clientX + 'px'; ring.style.top = e.clientY + 'px';
        ring.addEventListener('animationend', () => ring.remove());
        document.body.appendChild(ring);
      });
    });
    addEventListener('pointermove', setPointer, { passive: true });
    addEventListener('pointerdown', setPointer, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { pointer = null; if (reduceMotion) frame(performance.now()); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !reduceMotion) requestAnimationFrame(frame); });
    new MutationObserver(() => { readColors(); if (reduceMotion) frame(performance.now()); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { readColors(); if (reduceMotion) frame(performance.now()); });
    new ResizeObserver(() => { layout(); if (reduceMotion) frame(performance.now()); }).observe(canvas);
    readColors();
    layout();
    requestAnimationFrame(frame);
  }
})();
