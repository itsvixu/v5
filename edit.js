/* ============================================================
   VIXU edit mode. Loaded by main.js only when the page is opened
   from a local copy with ?edit=1 (never on the live site).

   What it does, on the real page with the real styling:
   - click any text and type
   - hover a block for Up, Down, Duplicate, Delete and image tools
   - drop image files onto an image slot (several files fill the
     empty slots in order)
   - the Gaps panel lists every empty image slot
   - Handover saves one file that Claude applies to the site

   Nothing here changes a file on disk. It only writes the handover
   file you choose to save.
   ============================================================ */
(function () {
  'use strict';

  var body = document.body;
  var head = document.querySelector('.case-head');
  var main = document.querySelector('.case-main');
  var toc = document.querySelector('.toc');
  var slug = body.getAttribute('data-case') || 'page';

  var TEXT = 'h1,h2,h3,p,li,dt,dd,figcaption,.name,.what,td,th,.n,.l,.sub,.lead,blockquote footer';
  var MOVABLE = [
    '.case-main > section', '.case-main section > p', '.case-main section > ul', '.case-main section > ol',
    '.case-main section > figure', '.case-main section > article', '.case-main section > .miss',
    '.case-main section > .figs', '.case-main section > .slots', '.case-main section > table',
    'article.decision > figure', 'article.decision > p', 'article.decision > dl > div',
    '.miss > p', '.miss > figure', '.slots > figure', '.case-head .facts > div', '.case-main > figure'
  ].join(',');

  /* ---------- small helpers ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function slugify(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'image'; }
  function pagePath() {
    var parts = decodeURIComponent(location.pathname).split('/').filter(Boolean);
    return parts.slice(-2).join('/');
  }
  function imageDir() {
    var dir = pagePath().split('/')[0];
    return dir === 'lab' ? 'images/' + slug + '/' : 'images/work/';
  }
  function stamp() {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
  }

  if (!head || !main) {
    var warn = el('div', 'ed-banner', 'Edit mode works on the case study pages. Open one from the edit page.');
    document.body.appendChild(warn);
    return;
  }

  /* ---------- styles (injected so style.css stays untouched) ---------- */
  var css = [
    'body[data-editing]{padding-bottom:76px}',
    'body[data-editing] .review-bar{display:none!important}',
    '[data-ed]{outline:1px dashed transparent;outline-offset:2px;cursor:text}',
    '[data-ed]:hover{outline-color:#8aa89a}',
    '[data-ed]:focus{outline:2px solid #17402f;background:rgba(23,64,47,.05)}',
    '.ed-sel{outline:2px solid #17402f!important;outline-offset:4px}',
    '.ed-over{outline:3px dashed #17402f!important;outline-offset:4px;background:rgba(23,64,47,.06)}',
    '.ed-flash{animation:edflash 1.2s ease}',
    '@keyframes edflash{0%{background:rgba(255,214,0,.5)}100%{background:transparent}}',
    '.ed-bar{position:fixed;left:0;right:0;bottom:0;z-index:9000;background:#10231b;color:#fff;font:14px/1.3 system-ui,sans-serif;display:flex;gap:10px;align-items:center;padding:10px 16px;flex-wrap:wrap}',
    '.ed-bar strong{font-weight:700}',
    '.ed-bar .ed-status{flex:1;min-width:160px;opacity:.85}',
    '.ed-bar button,.ed-ctl button,.ed-panel button{font:inherit;cursor:pointer;border:1px solid #fff;background:transparent;color:#fff;padding:6px 12px;border-radius:0}',
    '.ed-bar button:hover,.ed-ctl button:hover{background:#fff;color:#10231b}',
    '.ed-bar button.ed-primary,.ed-panel button.ed-primary{background:#ffd23f;color:#10231b;border-color:#ffd23f;font-weight:700}',
    '.ed-ctl{position:absolute;z-index:8000;background:#10231b;display:none;gap:4px;padding:4px;font:13px system-ui,sans-serif;flex-wrap:wrap;max-width:420px}',
    '.ed-ctl button{padding:3px 8px;font-size:13px}',
    '.ed-panel{position:fixed;top:0;right:0;bottom:56px;width:min(360px,100vw);z-index:8500;background:#fff;color:#10231b;border-left:2px solid #10231b;overflow:auto;padding:18px;font:14px/1.45 system-ui,sans-serif;display:none}',
    '.ed-panel h2{font-size:16px;margin:0 0 8px}',
    '.ed-panel h3{font-size:14px;margin:18px 0 6px}',
    '.ed-panel ul{list-style:none;margin:0;padding:0}',
    '.ed-panel li{border-top:1px solid #d7ddd9;padding:8px 0}',
    '.ed-panel li a{color:#10231b;font-weight:700;cursor:pointer;text-decoration:underline}',
    '.ed-panel li span{display:block;color:#4a5a52;font-size:13px}',
    '.ed-panel textarea{width:100%;min-height:90px;font:inherit;border:1px solid #10231b;padding:8px;box-sizing:border-box}',
    '.ed-panel button{border-color:#10231b;color:#10231b;margin-top:8px}',
    '.ed-panel .ed-x{float:right;margin:0;padding:2px 8px}',
    '.ed-toast{position:fixed;left:50%;transform:translateX(-50%);bottom:74px;background:#ffd23f;color:#10231b;padding:8px 14px;z-index:9100;font:14px system-ui,sans-serif;display:none}',
    '.ed-toast button{margin-left:10px;font:inherit;border:1px solid #10231b;background:transparent;cursor:pointer}',
    '.ed-banner{position:fixed;top:0;left:0;right:0;z-index:9200;background:#ffd23f;color:#10231b;padding:10px 16px;font:14px system-ui,sans-serif}',
    '.ed-banner button{margin-left:10px;font:inherit;cursor:pointer;border:1px solid #10231b;background:transparent;padding:3px 10px}'
  ].join('\n');
  var style = el('style'); style.textContent = css; document.head.appendChild(style);

  /* ---------- UI shell ---------- */
  var bar = el('div', 'ed-bar');
  var title = el('strong', '', 'Edit mode: ' + ($('h1', head) ? $('h1', head).textContent : slug));
  var status = el('span', 'ed-status', 'No changes yet.');
  var bUndo = el('button', '', 'Undo'); bUndo.title = 'Undo the last move, delete or text edit';
  var bGaps = el('button', '', 'Image gaps');
  var bHand = el('button', 'ed-primary', 'Handover');
  var bExit = el('button', '', 'Exit');
  [title, status, bUndo, bGaps, bHand, bExit].forEach(function (n) { bar.appendChild(n); });
  document.body.appendChild(bar);
  body.setAttribute('data-editing', '');
  body.setAttribute('data-review', ''); /* shows empty image slots and flags claims to confirm */

  var toast = el('div', 'ed-toast'); document.body.appendChild(toast);
  var toastTimer = null;
  function say(msg, undo) {
    toast.textContent = msg;
    if (undo) { var u = el('button', '', 'Undo'); u.addEventListener('click', function () { doUndo(); toast.style.display = 'none'; }); toast.appendChild(u); }
    toast.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.style.display = 'none'; }, 5000);
  }

  var ctl = el('div', 'ed-ctl'); document.body.appendChild(ctl);
  var panel = el('div', 'ed-panel'); document.body.appendChild(panel);
  var picker = el('input'); picker.type = 'file'; picker.accept = 'image/*'; picker.multiple = true; picker.style.display = 'none'; document.body.appendChild(picker);

  /* ---------- editable text ---------- */
  function makeEditable() {
    $all(TEXT, head).concat($all(TEXT, main)).forEach(function (n) {
      if (n.closest('.toc') || n.closest('.hole') && !n.classList.contains('what')) return;
      /* a block that holds lists, tags or other blocks stays structural: edit the pieces inside it */
      if (n.querySelector('ul,ol,table,figure,div,details,dl')) return;
      n.setAttribute('contenteditable', 'true');
      n.setAttribute('spellcheck', 'true');
      n.setAttribute('data-ed', '');
    });
  }
  makeEditable();
  /* open every More detail block so it can be edited; export closes them again */
  $all('details', main).forEach(function (d) { d.open = true; });

  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (t && t.hasAttribute && t.hasAttribute('data-ed') && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); t.blur(); }
  });
  document.addEventListener('paste', function (e) {
    var t = e.target;
    if (!(t && t.closest && t.closest('[data-ed]'))) return;
    e.preventDefault();
    var text = (e.clipboardData || window.clipboardData).getData('text/plain').replace(/\s*\n\s*/g, ' ');
    document.execCommand('insertText', false, text);
  });
  /* keep links in text from navigating while editing */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a');
    if (a && a.closest('[data-ed]')) e.preventDefault();
  }, true);

  /* ---------- history, drafts, dirty state ---------- */
  var history = [], before = null, dirty = false, saveTimer = null;
  var DRAFT = 'vixu-edit-draft:' + location.pathname;

  function state() { return { head: head.innerHTML, main: main.innerHTML }; }
  function snap() { history.push(state()); if (history.length > 40) history.shift(); }
  function restore(s) {
    head.innerHTML = s.head; main.innerHTML = s.main;
    makeEditable(); hideCtl(); refreshGaps();
  }
  function doUndo() {
    if (!history.length) { say('Nothing to undo.'); return; }
    restore(history.pop()); markDirty(); say('Undone.');
  }
  bUndo.addEventListener('click', doUndo);

  function markDirty() {
    dirty = true;
    status.textContent = 'Changes not yet handed over. A draft is kept in this browser.';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(autosave, 800);
    refreshGaps();
  }
  function autosave() {
    try {
      localStorage.setItem(DRAFT, JSON.stringify({ at: Date.now(), handed: false, head: head.innerHTML, main: main.innerHTML, toc: toc ? toc.innerHTML : '' }));
    } catch (err) { status.textContent = 'Draft too large to keep in the browser. Use Handover to save your work.'; }
  }
  document.addEventListener('focusin', function (e) { if (e.target.hasAttribute && e.target.hasAttribute('data-ed')) before = state(); });
  document.addEventListener('focusout', function (e) {
    if (!(e.target.hasAttribute && e.target.hasAttribute('data-ed')) || !before) return;
    var now = state();
    if (now.head !== before.head || now.main !== before.main) { history.push(before); if (history.length > 40) history.shift(); markDirty(); }
    before = null;
  });
  window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  /* offer to restore a saved draft */
  (function () {
    var raw = null; try { raw = localStorage.getItem(DRAFT); } catch (err) {}
    if (!raw) return;
    var d; try { d = JSON.parse(raw); } catch (err) { return; }
    var banner = el('div', 'ed-banner');
    banner.appendChild(document.createTextNode('A draft from ' + new Date(d.at).toLocaleString('en-GB') + (d.handed ? ' was handed over. ' : ' has not been handed over. ')));
    var r = el('button', '', 'Restore it'); var x = el('button', '', 'Discard it');
    r.addEventListener('click', function () { snap(); head.innerHTML = d.head; main.innerHTML = d.main; if (toc && d.toc) toc.innerHTML = d.toc; makeEditable(); refreshGaps(); markDirty(); banner.remove(); });
    x.addEventListener('click', function () { try { localStorage.removeItem(DRAFT); } catch (err) {} banner.remove(); });
    banner.appendChild(r); banner.appendChild(x); document.body.appendChild(banner);
  })();

  /* ---------- block controls ---------- */
  var current = null, hideTimer = null, switchTimer = null, pinned = null;
  function movableFor(node) {
    while (node && node !== document.body) { if (node.matches && node.matches(MOVABLE)) return node; node = node.parentNode; }
    return null;
  }
  function hideCtl() { pinned = null; ctl.style.display = 'none'; if (current) current.classList.remove('ed-sel'); current = null; }
  function showCtl(target) {
    if (current && current !== target) current.classList.remove('ed-sel');
    current = target; target.classList.add('ed-sel');
    ctl.innerHTML = '';
    var isFig = target.matches('figure.slot');
    function add(label, fn, tip) { var b = el('button', '', label); if (tip) b.title = tip; b.addEventListener('click', function (e) { e.preventDefault(); fn(); }); ctl.appendChild(b); }
    var parent = target.parentNode && movableFor(target.parentNode);
    if (parent) add('Parent', function () { pinned = parent; showCtl(parent); }, 'Select the block this sits inside');
    add('Up', function () { move(target, -1); });
    add('Down', function () { move(target, 1); });
    add('Duplicate', function () { duplicate(target); });
    add('Delete', function () { remove(target); });
    if (isFig) {
      add('Image', function () { pickFor(target); }, 'Choose an image file for this slot');
      add('Alt text', function () { editAlt(target); });
      add('Shape', function () { cycleShape(target); }, 'Wide, phone, square or thumbnail');
      if (target.querySelector('img')) add('Clear image', function () { clearImage(target); });
    } else if (!target.matches('section,dl > div,.facts > div')) {
      add('Add image slot below', function () { addSlot(target); });
    }
    ctl.style.display = 'flex';
    /* sit inside the block's top-right corner so the pointer never crosses a gap */
    var r = target.getBoundingClientRect();
    ctl.style.top = (r.top + window.scrollY + 6) + 'px';
    ctl.style.left = Math.max(8, Math.min(r.right + window.scrollX - ctl.offsetWidth - 6, window.innerWidth - ctl.offsetWidth - 8)) + 'px';
  }
  document.addEventListener('mouseover', function (e) {
    if (ctl.contains(e.target)) { clearTimeout(hideTimer); clearTimeout(switchTimer); return; }
    if (pinned) return; /* a clicked image or Parent stays selected until Esc or a click elsewhere */
    var m = movableFor(e.target);
    clearTimeout(hideTimer); clearTimeout(switchTimer);
    if (m && (main.contains(m) || head.contains(m))) {
      if (m === current) return;
      if (!current) showCtl(m); else switchTimer = setTimeout(function () { showCtl(m); }, 160);
    } else { hideTimer = setTimeout(hideCtl, 900); }
  });

  /* click an image slot to keep its controls up; Esc or a click elsewhere lets go */
  document.addEventListener('click', function (e) {
    if (ctl.contains(e.target) || (picker && e.target === picker)) return;
    var f = e.target.closest && e.target.closest('figure.slot');
    if (f && main.contains(f) && !e.target.closest('[data-ed]') && !e.target.closest('.hole')) { pinned = f; showCtl(f); return; }
    if (pinned) { pinned = null; if (!(e.target.closest && e.target.closest('[data-ed]'))) hideCtl(); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hideCtl(); });

  function siblingMovable(node, dir) {
    var s = dir < 0 ? node.previousElementSibling : node.nextElementSibling;
    while (s && !s.matches(MOVABLE)) s = dir < 0 ? s.previousElementSibling : s.nextElementSibling;
    return s;
  }
  function flash(node) { node.classList.remove('ed-flash'); void node.offsetWidth; node.classList.add('ed-flash'); }
  function move(node, dir) {
    var s = siblingMovable(node, dir);
    if (!s) { say(dir < 0 ? 'Already first.' : 'Already last.'); return; }
    snap();
    if (dir < 0) s.parentNode.insertBefore(node, s); else s.parentNode.insertBefore(node, s.nextElementSibling);
    afterStructure(node);
  }
  function duplicate(node) {
    snap();
    var c = node.cloneNode(true);
    $all('[id]', c).concat(c.id ? [c] : []).forEach(function (n) {
      var base = n.id, i = 2; while (document.getElementById(base + '-' + i)) i++;
      n.id = base + '-' + i;
      if (n.hasAttribute('data-nav')) n.setAttribute('data-nav', n.getAttribute('data-nav') + ' (copy)');
    });
    node.parentNode.insertBefore(c, node.nextElementSibling);
    afterStructure(c);
  }
  function remove(node) {
    snap();
    var next = node.nextElementSibling;
    node.parentNode.removeChild(node);
    hideCtl(); afterStructure(null);
    say('Deleted.', true);
  }
  function afterStructure(node) {
    makeEditable();
    if (toc && $all('.case-main > section', document).length) rebuildToc();
    markDirty();
    if (node) { hideCtl(); node.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); flash(node); }
  }
  function rebuildToc() {
    if (!toc) return;
    var ol = $('ol', toc); if (!ol) return;
    ol.innerHTML = '';
    $all('.case-main > section[id]').forEach(function (s) {
      var li = el('li'), a = el('a'); a.href = '#' + s.id;
      a.textContent = s.getAttribute('data-nav') || ($('h2', s) ? $('h2', s).textContent : s.id);
      li.appendChild(a); ol.appendChild(li);
    });
  }

  /* ---------- image slots ---------- */
  var IMG_STYLE = 'display:block;width:100%;height:auto;border:1px solid var(--line)';
  var SHAPES = ['wide', 'phone', 'square', 'thumb'];
  function setShape(fig, shape) {
    fig.setAttribute('data-r', shape);
    if (fig.parentNode && fig.parentNode.classList.contains('slots') && shape === 'wide') fig.style.flexBasis = '100%';
    else { fig.style.removeProperty('flex-basis'); if (!fig.getAttribute('style')) fig.removeAttribute('style'); }
  }
  function cycleShape(fig) {
    snap();
    var i = SHAPES.indexOf(fig.getAttribute('data-r'));
    setShape(fig, SHAPES[(i + 1) % SHAPES.length]);
    markDirty(); showCtl(fig); say('Shape: ' + fig.getAttribute('data-r'));
  }
  function shapeFor(fig, w, h) {
    var r = w / h, cur = fig.getAttribute('data-r');
    if (cur === 'thumb' && r >= 1) return 'thumb';
    return r > 1.25 ? 'wide' : (r > 0.85 ? 'square' : 'phone');
  }
  function editAlt(fig) {
    var img = $('img', fig);
    var cur = img ? img.getAttribute('alt') || '' : (($('.what', fig) || {}).textContent || '');
    var v = window.prompt('Alt text: describe the image for someone who cannot see it.', cur);
    if (v === null) return;
    snap();
    if (img) { img.setAttribute('alt', v); img.removeAttribute('data-ed-auto'); } else { var w = $('.what', fig); if (w) w.textContent = v; }
    markDirty();
  }
  function clearImage(fig) {
    var img = $('img', fig); if (!img) return;
    snap();
    var hole = el('div', 'hole');
    hole.appendChild(el('span', 'todo', 'Image to add'));
    var w = el('span', 'what', img.getAttribute('alt') || 'Describe the image to add.');
    hole.appendChild(w);
    img.replaceWith(hole);
    afterStructure(fig);
  }
  function addSlot(after) {
    snap();
    var fig = el('figure', 'slot'); fig.setAttribute('data-r', 'wide');
    fig.appendChild(el('span', 'name', 'New image'));
    var hole = el('div', 'hole');
    hole.appendChild(el('span', 'todo', 'Image to add'));
    hole.appendChild(el('span', 'what', 'Describe what goes here.'));
    fig.appendChild(hole);
    after.parentNode.insertBefore(fig, after.nextElementSibling);
    afterStructure(fig);
  }

  function fileToJpeg(file) {
    return new Promise(function (resolve, reject) {
      if (!/^image\/(png|jpe?g|webp|gif|heic)$/i.test(file.type)) { reject(new Error('Not a supported image: ' + file.name)); return; }
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var max = 1800, s = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
        var w = Math.round(im.naturalWidth * s), h = Math.round(im.naturalHeight * s);
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
        URL.revokeObjectURL(url);
        resolve({ dataUrl: c.toDataURL('image/jpeg', 0.86), w: w, h: h });
      };
      im.onerror = function () { URL.revokeObjectURL(url); reject(new Error('Could not read ' + file.name)); };
      im.src = url;
    });
  }
  function usedNames() {
    return $all('img', main).map(function (i) { return (i.getAttribute('data-ed-file') || i.getAttribute('src') || '').split('/').pop(); });
  }
  function fillSlot(fig, img) {
    var name = ($('.name', fig) || {}).textContent || 'image';
    var existing = $('img', fig), hole = $('.hole', fig), node = existing;
    if (!node) {
      node = document.createElement('img');
      var what = ($('.what', fig) || {}).textContent || '';
      node.setAttribute('alt', what); node.setAttribute('data-ed-auto', '1');
      node.setAttribute('loading', 'lazy'); node.setAttribute('style', IMG_STYLE);
      if (hole) hole.replaceWith(node); else fig.appendChild(node);
      var prev = fig.previousSibling;
      while (prev && prev.nodeType === 3 && !prev.textContent.trim()) prev = prev.previousSibling;
      if (prev && prev.nodeType === 8 && /IMAGE SLOT/.test(prev.textContent)) prev.parentNode.removeChild(prev);
    }
    var base = slug + '-' + slugify(name), file = base + '.jpg', n = 2, used = usedNames();
    while (used.indexOf(file) > -1 && node.getAttribute('data-ed-file') !== file) { file = base + '-' + n + '.jpg'; n++; }
    node.src = img.dataUrl;
    node.setAttribute('width', img.w); node.setAttribute('height', img.h);
    if (existing) { node.setAttribute('alt', name); node.setAttribute('data-ed-auto', '1'); }
    var shape = shapeFor(fig, img.w, img.h);
    if (shape !== fig.getAttribute('data-r')) setShape(fig, shape);
    node.setAttribute('data-ed-file', file);
  }
  function emptySlots() { return $all('figure.slot', main).filter(function (f) { return $('.hole', f); }); }
  async function applyFiles(files, start) {
    files = Array.prototype.slice.call(files);
    var targets = [start];
    if (files.length > 1) {
      var holes = emptySlots(), i = holes.indexOf(start);
      holes.forEach(function (h, k) { if (h !== start && (i < 0 || k > i)) targets.push(h); });
    }
    snap();
    var done = 0, problems = [];
    for (var k = 0; k < files.length && k < targets.length; k++) {
      try { fillSlot(targets[k], await fileToJpeg(files[k])); done++; } catch (err) { problems.push(err.message); }
    }
    afterStructure(null); markDirty();
    say(done + ' image' + (done === 1 ? '' : 's') + ' added.' + (files.length > targets.length ? ' ' + (files.length - targets.length) + ' left over: no more empty slots.' : '') + (problems.length ? ' ' + problems.join(' ') : ''));
  }
  function pickFor(fig) {
    picker.onchange = function () { if (picker.files.length) applyFiles(picker.files, fig); picker.value = ''; };
    picker.click();
  }
  document.addEventListener('click', function (e) {
    var h = e.target.closest && e.target.closest('.hole');
    if (h && main.contains(h) && !e.target.closest('[data-ed]')) pickFor(h.closest('figure.slot'));
  });

  var overEl = null;
  function setOver(n) { if (overEl && overEl !== n) overEl.classList.remove('ed-over'); overEl = n; if (n) n.classList.add('ed-over'); }
  window.addEventListener('dragover', function (e) {
    if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') < 0) return;
    e.preventDefault();
    var f = e.target.closest && e.target.closest('figure.slot');
    setOver(f && main.contains(f) ? f : null);
  });
  window.addEventListener('dragleave', function (e) { if (!e.relatedTarget) setOver(null); });
  window.addEventListener('drop', function (e) {
    if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
    e.preventDefault();
    var f = e.target.closest && e.target.closest('figure.slot');
    setOver(null);
    if (!f || !main.contains(f)) { say('Drop images onto an image slot.'); return; }
    applyFiles(e.dataTransfer.files, f);
  });

  /* ---------- gaps and handover panel ---------- */
  var gapsOpen = false;
  function refreshGaps() {
    var all = $all('figure.slot', main), holes = emptySlots();
    bGaps.textContent = 'Image gaps: ' + holes.length + ' of ' + all.length;
    if (!gapsOpen) return;
    renderPanel();
  }
  function renderPanel() {
    var holes = emptySlots(), all = $all('figure.slot', main);
    panel.innerHTML = '';
    var x = el('button', 'ed-x', 'Close'); x.addEventListener('click', function () { gapsOpen = false; panel.style.display = 'none'; });
    panel.appendChild(x);
    panel.appendChild(el('h2', '', 'Image gaps'));
    panel.appendChild(el('p', '', (all.length - holes.length) + ' of ' + all.length + ' slots filled. Drop files onto a slot, or several files onto one slot to fill the empty ones in order.'));
    var ul = el('ul');
    holes.forEach(function (f) {
      var li = el('li'), a = el('a', '', ($('.name', f) || {}).textContent || 'Image slot');
      a.addEventListener('click', function () { f.scrollIntoView({ block: 'center', behavior: 'smooth' }); flash(f); });
      li.appendChild(a); li.appendChild(el('span', '', ($('.what', f) || {}).textContent || ''));
      ul.appendChild(li);
    });
    if (!holes.length) ul.appendChild(el('li', '', 'No empty slots.'));
    panel.appendChild(ul);
    panel.appendChild(el('h3', '', 'Handover'));
    panel.appendChild(el('p', '', 'Saves one file with your text, order and images. Save it in the handover folder, then tell Claude to apply it.'));
    var ta = el('textarea'); ta.placeholder = 'Notes for Claude (optional). For example: tighten the second section, or use the lead view first.'; ta.id = 'ed-notes';
    ta.value = notes; ta.addEventListener('input', function () { notes = ta.value; });
    panel.appendChild(ta);
    var s = el('button', 'ed-primary', 'Save handover file'); s.addEventListener('click', save);
    panel.appendChild(s);
    panel.appendChild(el('h3', '', 'Tips'));
    panel.appendChild(el('p', '', 'Hover any block for Up, Down, Duplicate and Delete. Parent selects the section that contains it. Enter ends an edit; Shift+Enter adds a line break. This page also shows the current lens only: add ?lens=lead or ?lens=craft to edit the other view.'));
  }
  var notes = '';
  function openPanel() { gapsOpen = true; panel.style.display = 'block'; renderPanel(); }
  bGaps.addEventListener('click', function () { if (gapsOpen) { gapsOpen = false; panel.style.display = 'none'; } else openPanel(); });
  bHand.addEventListener('click', openPanel);
  bExit.addEventListener('click', function () {
    if (dirty && !window.confirm('You have changes that have not been handed over. Exit anyway? A draft stays in this browser.')) return;
    dirty = false;
    var q = location.search.replace(/([?&])edit=1&?/, '$1').replace(/[?&]$/, '');
    location.href = location.pathname + q;
  });

  /* ---------- export ---------- */
  function cleanClone(node, images) {
    var c = node.cloneNode(true);
    $all('img', c).forEach(function (im) {
      var src = im.getAttribute('src') || '';
      if (src.indexOf('data:') === 0) {
        var file = im.getAttribute('data-ed-file') || (slug + '-image-' + (images.length + 1) + '.jpg');
        var path = imageDir() + file;
        images.push({ path: path, dataUrl: src, altCheck: im.hasAttribute('data-ed-auto') });
        im.setAttribute('src', '../' + path);
      }
    });
    $all('*', c).forEach(function (n) {
      Array.prototype.slice.call(n.attributes).forEach(function (a) {
        if (a.name === 'contenteditable' || a.name === 'spellcheck' || a.name.indexOf('data-ed') === 0 || (a.name === 'open' && n.tagName === 'DETAILS')) n.removeAttribute(a.name);
      });
      if (n.tagName === 'A' && n.hasAttribute('aria-current') && n.closest('.toc')) n.removeAttribute('aria-current');
      if (n.hasAttribute('class')) {
        var k = Array.prototype.filter.call(n.classList, function (x) { return x.indexOf('ed-') !== 0; });
        if (k.length) n.className = k.join(' '); else n.removeAttribute('class');
      }
    });
    $all('b', c).forEach(function (b) { var s = document.createElement('strong'); s.innerHTML = b.innerHTML; b.replaceWith(s); });
    $all('i', c).forEach(function (b) { var s = document.createElement('em'); s.innerHTML = b.innerHTML; b.replaceWith(s); });
    return c;
  }
  function buildPayload() {
    var images = [];
    var h = cleanClone(head, images), m = cleanClone(main, images), t = toc ? cleanClone(toc, images) : null;
    var seen = {}; images = images.filter(function (i) { if (seen[i.path]) return false; seen[i.path] = 1; return true; });
    return {
      app: 'vixu-edit', version: 1, page: pagePath(), slug: slug, savedAt: new Date().toISOString(),
      notes: notes,
      head: h.innerHTML, toc: t ? t.innerHTML : null, main: m.innerHTML,
      images: images,
      emptySlots: emptySlots().length
    };
  }
  window.__vixuEditExport = buildPayload; /* used by the test harness */

  async function save() {
    var ta = $('#ed-notes'); if (ta) notes = ta.value;
    var payload = buildPayload(), json = JSON.stringify(payload);
    var name = 'handover-' + slug + '-' + stamp() + '.json';
    var ok = false;
    if (window.showSaveFilePicker) {
      try {
        var h = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'Handover file', accept: { 'application/json': ['.json'] } }] });
        var w = await h.createWritable(); await w.write(json); await w.close();
        name = h.name; ok = true;
      } catch (err) { if (err && err.name === 'AbortError') return; }
    }
    if (!ok) {
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
    }
    dirty = false;
    try { var d = JSON.parse(localStorage.getItem(DRAFT) || 'null'); if (d) { d.handed = true; localStorage.setItem(DRAFT, JSON.stringify(d)); } else { autosave(); var d2 = JSON.parse(localStorage.getItem(DRAFT)); d2.handed = true; localStorage.setItem(DRAFT, JSON.stringify(d2)); } } catch (err) {}
    status.textContent = 'Handed over as ' + name + '. Tell Claude to apply it.';
    say('Saved ' + name + (ok ? '' : ' to your Downloads folder. Move it into the handover folder.'));
  }

  refreshGaps();
})();
