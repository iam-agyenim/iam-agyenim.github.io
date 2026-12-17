/* ==========================================================================
   Project documentation: turns the blocks written in the admin's editor
   (text, headings, images, galleries, code, quotes, lists, tables, videos and
   embeds) into HTML, and wires up Copy buttons, code colours and image zoom.
   ========================================================================== */

window.DOC = (() => {
  const { esc, safeUrl, isExternal, toEmbed, isVideoFile, VS } = window.PF;

  /* ---------------------------------------------------- inline HTML */
  // Editor.js stores inline formatting as HTML. Keep only safe tags.
  const ALLOWED = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'MARK', 'CODE', 'A', 'BR', 'SUB', 'SUP']);
  const DROP = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'NOSCRIPT', 'TEXTAREA', 'SELECT']);
  function clean(html = '') {
    const tpl = document.createElement('template');
    tpl.innerHTML = String(html);
    const walk = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) return;
        if (child.nodeType === Node.ELEMENT_NODE && DROP.has(child.tagName)) { child.remove(); return; }
        if (child.nodeType !== Node.ELEMENT_NODE || !ALLOWED.has(child.tagName)) {
          if (child.nodeType === Node.ELEMENT_NODE) { walk(child); child.replaceWith(...child.childNodes); } else child.remove();
          return;
        }
        const href = child.tagName === 'A' ? child.getAttribute('href') : null;
        [...child.attributes].forEach((a) => child.removeAttribute(a.name));
        if (child.tagName === 'A') {
          const url = safeUrl(href || '');
          child.setAttribute('href', url);
          if (isExternal(url)) { child.setAttribute('target', '_blank'); child.setAttribute('rel', 'noopener'); }
        }
        walk(child);
      });
    };
    walk(tpl.content);
    return tpl.innerHTML;
  }

  /* --------------------------------------------------------- blocks */
  const caption = (c) => (c && String(c).replace(/<[^>]*>/g, '').trim() ? `<figcaption>${clean(c)}</figcaption>` : '');
  const img = (url, alt = '') => `<img src="${esc(safeUrl(url))}" alt="${esc(String(alt).replace(/<[^>]*>/g, ''))}" loading="lazy" data-zoom />`;

  // A video file in a gallery plays in place. Its poster is the .jpg of the same name.
  const clip = (url, label = '') => `<video src="${esc(safeUrl(url))}" poster="${esc(safeUrl(String(url).replace(/\.\w+(\?.*)?$/, '.jpg')))}" aria-label="${esc(String(label).replace(/<[^>]*>/g, ''))}" controls muted loop playsinline preload="metadata"></video>`;

  function list(items = [], style = 'unordered') {
    const tag = style === 'ordered' ? 'ol' : 'ul';
    const cls = style === 'checklist' ? ' class="checklist"' : '';
    return `<${tag}${cls}>${items.map((it) => {
      const item = typeof it === 'string' ? { content: it, items: [] } : it || {};
      const checked = style === 'checklist' && item.meta && item.meta.checked;
      return `<li${checked ? ' data-checked' : ''}>${clean(item.content)}${(item.items || []).length ? list(item.items, style) : ''}</li>`;
    }).join('')}</${tag}>`;
  }

  const LANG_NAMES = {
    plaintext: 'Text', javascript: 'JavaScript', typescript: 'TypeScript', python: 'Python', cpp: 'C++ / Arduino',
    csharp: 'C#', xml: 'HTML', css: 'CSS', json: 'JSON', bash: 'Terminal', java: 'Java', glsl: 'GLSL',
  };

  function block(b) {
    const d = (b && b.data) || {};
    switch (b && b.type) {
      case 'paragraph':
        return d.text ? `<p>${clean(d.text)}</p>` : '';
      case 'header': {
        const level = Math.min(4, Math.max(2, Number(d.level) || 2));
        return `<h${level}>${clean(d.text)}</h${level}>`;
      }
      case 'list':
        return list(d.items, d.style);
      case 'image': {
        const url = d.file && d.file.url;
        if (!url) return '';
        const cls = ['doc-image', d.stretched && 'wide', d.withBorder && 'bordered', d.withBackground && 'backed'].filter(Boolean).join(' ');
        return `<figure class="${cls}">${img(url, d.caption)}${caption(d.caption)}</figure>`;
      }
      case 'gallery': {
        const imgs = (d.images || []).filter((x) => x && x.url);
        if (!imgs.length) return '';
        return `<figure class="doc-gallery n${Math.min(imgs.length, 4)}${imgs.some((x) => isVideoFile(x.url)) ? ' has-clips' : ''}"><div class="doc-gallery-grid">${imgs.map((x) => `<div>${isVideoFile(x.url) ? clip(x.url, x.caption) : img(x.url, x.caption)}${x.caption ? `<span class="mono">${esc(x.caption)}</span>` : ''}</div>`).join('')}</div>${caption(d.caption)}</figure>`;
      }
      case 'code': {
        if (!d.code) return '';
        const lang = String(d.language || 'plaintext').replace(/[^\w+-]/g, '');
        const label = d.filename ? esc(d.filename) : esc(LANG_NAMES[lang] || lang);
        return `<figure class="doc-code"><div class="doc-code-bar mono"><span>${label}</span><button type="button" class="copy">Copy</button></div><pre><code class="language-${lang}">${esc(d.code)}</code></pre></figure>`;
      }
      case 'quote':
        return d.text ? `<blockquote class="doc-quote"><p>${clean(d.text)}</p>${d.caption ? `<cite class="mono">${clean(d.caption)}</cite>` : ''}</blockquote>` : '';
      case 'delimiter':
        return `<div class="doc-sep" aria-hidden="true">•${VS} •${VS} •${VS}</div>`;
      case 'table': {
        const rows = d.content || [];
        if (!rows.length) return '';
        const head = d.withHeadings ? rows[0] : null;
        const body = d.withHeadings ? rows.slice(1) : rows;
        return `<div class="doc-table"><table>${head ? `<thead><tr>${head.map((c) => `<th>${clean(c)}</th>`).join('')}</tr></thead>` : ''}<tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${clean(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      }
      case 'embed': {
        if (!d.url) return '';
        const inner = isVideoFile(d.url)
          ? `<video src="${esc(safeUrl(d.url))}" controls playsinline preload="metadata"></video>`
          : `<iframe src="${esc(toEmbed(d.url))}" title="${esc(String(d.caption || 'Embedded media').replace(/<[^>]*>/g, ''))}" allow="autoplay; fullscreen; xr-spatial-tracking" allowfullscreen loading="lazy"></iframe>`;
        return `<figure class="doc-embed"><div class="doc-embed-frame">${inner}</div>${caption(d.caption)}</figure>`;
      }
      default:
        return '';
    }
  }

  // Blocks marked draft are notes to myself ("TO ADD: …"). They show on my own
  // computer (localhost) so I can see what is missing, never on the live site.
  const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const blocks = (p) => ((p.doc && p.doc.blocks) || [])
    .filter((b) => !(b && b.draft) || LOCAL)
    .map((b) => (b && b.draft ? `<div class="doc-draft">${block(b)}</div>` : block(b)))
    .join('');

  /* -------------------------------------------------------- behaviour */
  function wire(scope, lightbox) {
    scope.querySelectorAll('.doc-code .copy').forEach((btn) => btn.addEventListener('click', async () => {
      const code = btn.closest('.doc-code').querySelector('code').textContent;
      try { await navigator.clipboard.writeText(code); btn.textContent = 'Copied'; }
      catch { btn.textContent = 'Press ⌘C'; }
      setTimeout(() => { btn.textContent = 'Copy'; }, 1600);
    }));
    const run = () => window.hljs && scope.querySelectorAll('.doc-code code').forEach((el) => {
      if (!el.className.includes('plaintext')) window.hljs.highlightElement(el);
    });
    if (window.hljs) run(); else window.addEventListener('load', run, { once: true });
    if (lightbox) scope.querySelectorAll('img[data-zoom]').forEach((im) => im.addEventListener('click', () => lightbox(im)));
  }

  return { blocks, clean, wire };
})();
