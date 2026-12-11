// Editor anotací pro QA: nedestruktivní – originál zůstává, anotace se ukládají jako vrstvy (c.ann), do buňky jde sloučený PNG (c.view).
(() => {
  const ed = $('#ed'), cv = $('#edc'), ctx = cv.getContext('2d'), txt = $('#edtxt');
  const TOOLS = [['select', IC['mouse-pointer-2'], 'Výběr a přesun objektů'], ['arrow', IC['arrow-big-right-dash'], 'Šipka'], ['rect', IC.square, 'Obdélník'], ['ellipse', IC.circle, 'Elipsa'], ['hl', IC.highlighter, 'Zvýraznit'], ['num', IC.number, 'Číslo'], ['text', IC['type-outline'], 'Text'], ['blur', IC.blur, 'Rozmazat'], ['ruler', IC.ruler, 'Pravítko'], ['pick', IC.pipette, 'Pipeta'], ['crop', IC.crop, 'Ořez']];
  const COLS = ['#ff3b30', '#ffcc00', '#4cd964', '#4aa3ff', '#ffffff', '#000000'];
  const ICACHE = {};   // vložené obrázky (načtené)
  let curCell = null;
  const ZP = () => ({ t: 0, r: 0, b: 0, l: 0, c: '#ffffff' });
  let pad = ZP();
  const hasPad = () => pad.t || pad.r || pad.b || pad.l;
  let selIdx = -1, drag = null, custom = null, img, items, crop, sel = null, tool = 'arrow', color = COLS[0], hist, hi, cur, onSave, pending;

  const snapH = () => { hist = hist.slice(0, hi + 1); hist.push(JSON.stringify({ items, crop, pad })); hi = hist.length - 1; };
  const restore = () => { const s = JSON.parse(hist[hi]); items = s.items; crop = s.crop; pad = s.pad || ZP(); sel = null; selIdx = -1; applyView(); };
  const undoE = () => { if (hi > 0) { hi--; restore(); } };
  const redoE = () => { if (hi < hist.length - 1) { hi++; restore(); } };
  const lum = c => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000; };
  const contrast = c => lum(c) > 150 ? '#000' : '#fff';
  const ox = () => crop ? crop.x : -pad.l, oy = () => crop ? crop.y : -pad.t;
  const sceneW = () => img.naturalWidth + pad.l + pad.r, sceneH = () => img.naturalHeight + pad.t + pad.b;
  const size = () => +$('#edw').value;

  // text zapsaný do obrázku má vždy zvolenou barvu (obrys v opačném odstínu jen pomáhá čitelnosti)
  function label(g, t, x, y, fs, col, align, base) {
    g.font = `bold ${fs}px sans-serif`; g.textAlign = align; g.textBaseline = base; g.lineJoin = 'round'; g.lineWidth = fs / 5;
    g.strokeStyle = contrast(col); g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y);
  }
  function pix(g, x, y, w, h) {
    const bs = Math.max(8, Math.round(img.naturalWidth / 160)), tw = Math.max(1, Math.ceil(w / bs)), th = Math.max(1, Math.ceil(h / bs));
    const t = document.createElement('canvas'); t.width = tw; t.height = th;
    t.getContext('2d').drawImage(img, x, y, w, h, 0, 0, tw, th);
    g.imageSmoothingEnabled = false; g.drawImage(t, 0, 0, tw, th, x, y, w, h);
  }
  function drawItem(g, it) {
    const { x1, y1, x2, y2 } = it, x = Math.min(x1, x2), y = Math.min(y1, y2), w = Math.abs(x2 - x1), h = Math.abs(y2 - y1);
    g.save(); g.strokeStyle = g.fillStyle = it.color; g.lineWidth = it.w; g.lineCap = 'round';
    switch (it.t) {
      case 'img': { const im = ICACHE[it.file]; g.imageSmoothingQuality = 'high'; if (im) g.drawImage(im, x, y, w, h); else { g.fillStyle = '#888'; g.fillRect(x, y, w, h); } if (it.w > 0) { g.lineWidth = it.w; g.strokeStyle = it.color; g.strokeRect(x, y, w, h); } break; }
      case 'rect': g.strokeRect(x, y, w, h); break;
      case 'ellipse': g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, 7); g.stroke(); break;
      case 'hl': g.globalAlpha = .35; g.fillRect(x, y, w, h); break;
      case 'blur': pix(g, x, y, w, h); break;
      case 'crop': g.setLineDash([8, 6]); g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(x, y, w, h); break;
      case 'arrow': {
        const a = Math.atan2(y2 - y1, x2 - x1), L = 10 + it.w * 3;
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - L * Math.cos(a - .45), y2 - L * Math.sin(a - .45)); g.lineTo(x2 - L * Math.cos(a + .45), y2 - L * Math.sin(a + .45)); g.closePath(); g.fill(); break;
      }
      case 'ruler': {
        const len = Math.hypot(x2 - x1, y2 - y1), a = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(a) * 8, ny = Math.cos(a) * 8;
        g.lineWidth = Math.min(it.w, 3);
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.moveTo(x1 - nx, y1 - ny); g.lineTo(x1 + nx, y1 + ny); g.moveTo(x2 - nx, y2 - ny); g.lineTo(x2 + nx, y2 + ny); g.stroke();
        label(g, `${Math.round(len)} px  (${Math.round(w)}×${Math.round(h)})`, (x1 + x2) / 2, (y1 + y2) / 2 - 14 - it.w, 11 + it.w, it.color, 'center', 'middle'); break;
      }
      case 'pickmark': {   // značka + v místě kliknutí a vedle ní text s kódem barvy (ve zvolené barvě)
        const arm = 8 + it.w * 1.5, fs = 11 + it.w;
        const cross = () => { g.beginPath(); g.moveTo(x1 - arm, y1); g.lineTo(x1 + arm, y1); g.moveTo(x1, y1 - arm); g.lineTo(x1, y1 + arm); g.stroke(); };
        g.lineCap = 'butt'; g.strokeStyle = contrast(it.color); g.lineWidth = 4; cross(); g.strokeStyle = it.color; g.lineWidth = 2; cross();
        g.font = `bold ${fs}px sans-serif`;
        const tw = g.measureText(it.text).width, minX = ox(), maxX = ox() + cv.width;
        if (x1 + arm + 6 + tw < maxX) label(g, it.text, x1 + arm + 6, y1, fs, it.color, 'left', 'middle');                 // vpravo
        else if (x1 - arm - 6 - tw > minX) label(g, it.text, x1 - arm - 6, y1, fs, it.color, 'right', 'middle');          // vlevo
        else label(g, it.text, Math.max(minX + tw / 2, Math.min(maxX - tw / 2, x1)), y1 + arm + fs, fs, it.color, 'center', 'middle'); break;   // pod značkou
      }
      case 'num': {
        const r = 12 + it.w * 2; g.beginPath(); g.arc(x1, y1, r, 0, 7); g.fill();
        g.fillStyle = contrast(it.color); g.font = `bold ${r * 1.3}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(it.n, x1, y1 + 1); break;
      }
      case 'text': label(g, it.text, x1, y1, 14 + it.w * 3, it.color, 'left', 'top'); break;
    }
    g.restore();
  }
  const paintScene = g => { if (hasPad()) { g.fillStyle = pad.c; g.fillRect(-pad.l, -pad.t, sceneW(), sceneH()); } g.drawImage(img, 0, 0); items.forEach(it => drawItem(g, it)); };
  function draw() {
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.save(); ctx.translate(-ox(), -oy());
    paintScene(ctx);
    if (cur) drawItem(ctx, cur);
    if (selIdx >= 0 && items[selIdx]) drawSelection(ctx, items[selIdx]);
    if (sel) {   // čekající výběr ořezu: ztmavit okolí
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.rect(ox(), oy(), cv.width, cv.height); ctx.rect(sel.x, sel.y, sel.w, sel.h); ctx.fill('evenodd');
      ctx.setLineDash([8, 6]); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(sel.x, sel.y, sel.w, sel.h);
    }
    ctx.restore();
    ui();
  }
  function applyView() { cv.width = crop ? crop.w : sceneW(); cv.height = crop ? crop.h : sceneH(); draw(); }
  function ui() {
    $('#edcropbar').hidden = !sel; $('#edcropreset').hidden = !crop; $('#eddel').hidden = !(selIdx >= 0 && items[selIdx]);
    $('#edcropinfo').textContent = sel ? `${sel.w} × ${sel.h} px` : '';
  }
  function bar() {
    $('#edtools').innerHTML = TOOLS.map(([k, ic, name]) => `<button data-t="${k}" class="tipr${k === tool ? ' on' : ''}" data-tip="${name}">${ic}</button>`).join('');
    $('#edpicklbl').hidden = tool !== 'pick';
    $('#edcols').innerHTML = (custom ? [...COLS, custom] : COLS).map(c => `<i data-c="${c}" style="background:${c}" class="${c === color ? 'on' : ''}"></i>`).join('');
    $('#edcolor').value = color;
    cv.style.cursor = tool === 'select' ? 'default' : '';
  }
  $('#edcolor').oninput = e => { color = e.target.value; if (!COLS.includes(color)) custom = color; bar(); applyToSel('color'); };
  $('#edcolor').onchange = () => { if (selIdx >= 0) snapH(); };
  $('#edtools').onclick = e => { const b = e.target.closest('button'); if (b) { tool = b.dataset.t; sel = null; if (tool !== 'select') selIdx = -1; bar(); draw(); } };
  $('#edcols').onclick = e => { if (e.target.dataset.c) { color = e.target.dataset.c; bar(); if (applyToSel('color')) snapH(); } };
  $('#edundo').onclick = undoE; $('#edredo').onclick = redoE;

  // velikost: posuvník + číslo, které lze přepsat
  $('#edw').oninput = e => { $('#edwn').value = e.target.value; applyToSel('w'); };
  $('#edw').onchange = () => { if (selIdx >= 0) snapH(); };
  $('#edwn').oninput = e => { const v = Math.round(+e.target.value); if (v) { $('#edw').value = Math.max(1, Math.min(40, v)); applyToSel('w'); } };
  $('#edwn').onchange = () => { $('#edwn').value = $('#edw').value; if (selIdx >= 0) snapH(); };

  // ořez: výběr -> potvrzení -> zobrazí se jen vybraná oblast
  const cropOk = () => { if (!sel) return; crop = sel; sel = null; snapH(); applyView(); };
  const cropNo = () => { sel = null; draw(); };
  $('#edcropok').onclick = cropOk; $('#edcropno').onclick = cropNo;
  $('#edcropreset').onclick = () => { crop = null; sel = null; snapH(); applyView(); };

  const pos = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width + ox(), y: (e.clientY - r.top) * cv.height / r.height + oy() }; };
  cv.onpointerdown = e => {
    if (e.button) return;
    const p = pos(e), w = size();
    if (tool === 'select') return selectDown(e, p);
    if (tool === 'pick') {   // pipeta: barva z originálního snímku, kód se zkopíruje do schránky
      const t = document.createElement('canvas'); t.width = img.naturalWidth; t.height = img.naturalHeight; const tg = t.getContext('2d'); tg.drawImage(img, 0, 0);
      const inImg = p.x >= 0 && p.y >= 0 && p.x < t.width && p.y < t.height, pc = parseInt(pad.c.slice(1), 16);
      const d = !inImg ? [pc >> 16, (pc >> 8) & 255, pc & 255] : tg.getImageData(Math.max(0, Math.min(t.width - 1, Math.floor(p.x))), Math.max(0, Math.min(t.height - 1, Math.floor(p.y))), 1, 1).data;
      const hex = '#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join('');
      const text = `${hex} (rgb ${d[0]}, ${d[1]}, ${d[2]})`;
      navigator.clipboard.writeText(hex).catch(() => {});
      $('#edinfo').textContent = `Barva ${text} · zkopírováno`;
      if ($('#edpickmk').checked) {   // zapsat do obrázku zvolenou barvou (aktuální barva se nemění)
        items.push({ t: 'pickmark', x1: p.x, y1: p.y, x2: p.x, y2: p.y, color, w, text }); snapH(); draw();
      } else { color = hex; if (!COLS.includes(hex)) custom = hex; bar(); }
      return;
    }
    if (tool === 'text') { pending = { p, w }; txt.style.left = e.clientX + 'px'; txt.style.top = e.clientY + 'px'; txt.value = ''; txt.hidden = false; setTimeout(() => txt.focus(), 0); return; }
    if (tool === 'num') { items.push({ t: 'num', x1: p.x, y1: p.y, x2: p.x, y2: p.y, color, w, n: Math.max(0, ...items.filter(i => i.t === 'num').map(i => i.n)) + 1 }); snapH(); draw(); return; }
    cur = { t: tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y, color, w }; cv.setPointerCapture(e.pointerId);
  };
  cv.onpointermove = e => { if (drag) return dragMove(e); if (tool === 'select' && !cur) return hoverCursor(e); if (!cur) return; const p = pos(e); cur.x2 = p.x; cur.y2 = p.y; draw(); };
  cv.onpointerup = () => {
    if (drag) return dragEnd();
    if (!cur) return;
    const c = cur; cur = null;
    if (Math.hypot(c.x2 - c.x1, c.y2 - c.y1) > 6) {
      if (c.t === 'crop') {
        const x0 = ox(), y0 = oy(), x1 = Math.max(x0, Math.min(x0 + cv.width, Math.min(c.x1, c.x2))), y1 = Math.max(y0, Math.min(y0 + cv.height, Math.min(c.y1, c.y2)));
        const x2 = Math.max(x0, Math.min(x0 + cv.width, Math.max(c.x1, c.x2))), y2 = Math.max(y0, Math.min(y0 + cv.height, Math.max(c.y1, c.y2)));
        if (x2 - x1 > 4 && y2 - y1 > 4) sel = { x: Math.round(x1), y: Math.round(y1), w: Math.round(x2 - x1), h: Math.round(y2 - y1) };
      } else { items.push(c); snapH(); }
    }
    draw();
  };
  // ---------- Výběr a úprava nakreslených objektů ----------
  const kpx = () => { const r = cv.getBoundingClientRect(); return r.width ? cv.width / r.width : 1; };   // obrazové px na 1 px obrazovky
  const BOX = new Set(['rect', 'ellipse', 'hl', 'blur', 'img']);
  function textW(fs, t) { ctx.save(); ctx.font = `bold ${fs}px sans-serif`; const w = ctx.measureText(t).width; ctx.restore(); return w; }
  function bboxOf(it) {
    const x = Math.min(it.x1, it.x2), y = Math.min(it.y1, it.y2), w = Math.abs(it.x2 - it.x1), h = Math.abs(it.y2 - it.y1);
    if (it.t === 'num') { const r = 12 + it.w * 2; return { x: it.x1 - r, y: it.y1 - r, w: 2 * r, h: 2 * r }; }
    if (it.t === 'text') { const fs = 14 + it.w * 3; return { x: it.x1, y: it.y1, w: textW(fs, it.text), h: fs * 1.25 }; }
    if (it.t === 'pickmark') {
      const arm = 8 + it.w * 1.5, fs = 11 + it.w, tw = textW(fs, it.text), minX = ox(), maxX = ox() + cv.width;
      let lx, ly = it.y1 - fs * 0.7;
      if (it.x1 + arm + 6 + tw < maxX) lx = it.x1 + arm + 6; else if (it.x1 - arm - 6 - tw > minX) lx = it.x1 - arm - 6 - tw; else { lx = Math.max(minX, Math.min(maxX - tw, it.x1 - tw / 2)); ly = it.y1 + arm + fs * 0.3; }
      const x0 = Math.min(it.x1 - arm, lx), y0 = Math.min(it.y1 - arm, ly), x3 = Math.max(it.x1 + arm, lx + tw), y3 = Math.max(it.y1 + arm, ly + fs * 1.4);
      return { x: x0, y: y0, w: x3 - x0, h: y3 - y0 };
    }
    if (it.t === 'ruler') return { x: x - 8, y: y - 26 - it.w, w: w + 16, h: h + 34 + it.w };
    return { x, y, w, h };
  }
  function distSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy; let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }
  function hitItem(it, p, tol) {
    const b = bboxOf(it);
    switch (it.t) {
      case 'rect': { const x2 = b.x + b.w, y2 = b.y + b.h, t = tol + it.w / 2;   // jen obrys (aby šlo vybrat i objekty pod rámečkem)
        const inside = p.x >= b.x - t && p.x <= x2 + t && p.y >= b.y - t && p.y <= y2 + t, inner = p.x > b.x + t && p.x < x2 - t && p.y > b.y + t && p.y < y2 - t; return inside && !inner; }
      case 'ellipse': { const rx = b.w / 2, ry = b.h / 2; if (!rx || !ry) return false; const r = Math.hypot((p.x - b.x - rx) / rx, (p.y - b.y - ry) / ry); return Math.abs(r - 1) * Math.min(rx, ry) <= tol + it.w / 2; }
      case 'arrow': case 'ruler': return distSeg(p.x, p.y, it.x1, it.y1, it.x2, it.y2) <= tol + it.w / 2 + (it.t === 'arrow' ? 4 : 0);
      case 'num': return Math.hypot(p.x - it.x1, p.y - it.y1) <= b.w / 2 + tol;
      default: return p.x >= b.x - tol && p.x <= b.x + b.w + tol && p.y >= b.y - tol && p.y <= b.y + b.h + tol;   // zvýraznění, rozmazání, text, značka pipety
    }
  }
  function hitIndex(p) { const tol = 6 * kpx(); for (let i = items.length - 1; i >= 0; i--) if (hitItem(items[i], p, tol)) return i; return -1; }
  function handlesOf(it) {
    if (BOX.has(it.t)) { const b = bboxOf(it); return [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]]; }
    if (it.t === 'arrow' || it.t === 'ruler') return [[it.x1, it.y1], [it.x2, it.y2]];
    return [];
  }
  function drawSelection(g, it) {
    const k = kpx(), b = bboxOf(it), pad = 3 * k, box = () => g.strokeRect(b.x - pad, b.y - pad, b.w + 2 * pad, b.h + 2 * pad);
    g.save(); g.setLineDash([]); g.strokeStyle = '#fff'; g.lineWidth = 3 * k; box();
    g.setLineDash([6 * k, 4 * k]); g.strokeStyle = '#1e6fe0'; g.lineWidth = 1.5 * k; box(); g.setLineDash([]);
    const s = 8 * k; g.fillStyle = '#fff'; g.strokeStyle = '#1e6fe0'; g.lineWidth = 1.5 * k;
    for (const [hx, hy] of handlesOf(it)) { g.fillRect(hx - s / 2, hy - s / 2, s, s); g.strokeRect(hx - s / 2, hy - s / 2, s, s); }
    g.restore();
  }
  function selectItem(i) {   // do ovládacích prvků se přenese barva a velikost vybraného objektu
    selIdx = i; const it = items[i]; color = it.color; if (!COLS.includes(color)) custom = color;
    $('#edw').value = $('#edwn').value = Math.max(1, Math.min(40, Math.round(it.w || 4))); bar();
  }
  function selectDown(e, p) {
    const k = kpx();
    if (selIdx >= 0 && items[selIdx]) {
      const it = items[selIdx], hs = handlesOf(it);
      for (let i = 0; i < hs.length; i++) if (Math.hypot(p.x - hs[i][0], p.y - hs[i][1]) <= 9 * k) { drag = { mode: 'handle', h: i, box: BOX.has(it.t) ? bboxOf(it) : null, moved: false }; cv.setPointerCapture(e.pointerId); return; }
    }
    const i = hitIndex(p);
    if (i < 0) { selIdx = -1; draw(); return; }
    selectItem(i); drag = { mode: 'move', last: p, moved: false }; cv.setPointerCapture(e.pointerId); draw();
  }
  function dragMove(e) {
    const p = pos(e), it = items[selIdx]; if (!it) return;
    if (drag.mode === 'move') {
      const dx = p.x - drag.last.x, dy = p.y - drag.last.y;
      if (dx || dy) { drag.moved = true; it.x1 += dx; it.x2 += dx; it.y1 += dy; it.y2 += dy; drag.last = p; }
    } else {
      drag.moved = true;
      if (drag.box) { const b = drag.box, opp = [[b.x + b.w, b.y + b.h], [b.x, b.y + b.h], [b.x + b.w, b.y], [b.x, b.y]][drag.h]; let nx = p.x, ny = p.y; if (it.t === 'img') { const w = Math.max(10, Math.abs(p.x - opp[0])); nx = opp[0] + (p.x >= opp[0] ? 1 : -1) * w; ny = opp[1] + (p.y >= opp[1] ? 1 : -1) * w * (b.h / b.w); }   // vložený obrázek se zvětšuje v původním poměru stran
        it.x1 = opp[0]; it.y1 = opp[1]; it.x2 = nx; it.y2 = ny; }
      else if (drag.h === 0) { it.x1 = p.x; it.y1 = p.y; } else { it.x2 = p.x; it.y2 = p.y; }
    }
    draw();
  }
  function dragEnd() { if (drag && drag.moved) snapH(); drag = null; draw(); }
  function hoverCursor(e) {
    const p = pos(e), k = kpx(); let c = 'default';
    if (selIdx >= 0 && items[selIdx] && handlesOf(items[selIdx]).some(h => Math.hypot(p.x - h[0], p.y - h[1]) <= 9 * k)) c = 'nwse-resize';
    else if (hitIndex(p) >= 0) c = 'move';
    cv.style.cursor = c;
  }
  function applyToSel(prop) {
    const it = items[selIdx]; if (selIdx < 0 || !it) return false;
    if (prop === 'color') it.color = color; else it.w = size();
    draw(); return true;
  }
  function delSel() { if (selIdx < 0) return; items.splice(selIdx, 1); selIdx = -1; snapH(); draw(); }
  $('#eddel').onclick = delSel;
  function editText(i) {
    const it = items[i], r = cv.getBoundingClientRect(), k = kpx(); pending = { edit: i };
    txt.style.left = (r.left + (it.x1 - ox()) / k) + 'px'; txt.style.top = (r.top + (it.y1 - oy()) / k) + 'px';
    txt.value = it.text; txt.hidden = false; setTimeout(() => { txt.focus(); txt.select(); }, 0);
  }
  cv.ondblclick = e => { if (tool !== 'select') return; const i = hitIndex(pos(e)); if (i >= 0 && items[i].t === 'text') editText(i); };

  function commitText() {
    const v = txt.value.trim(); txt.hidden = true;
    if (pending && pending.edit !== undefined) {   // úprava existujícího textu (dvojklik)
      const it = items[pending.edit];
      if (it) { if (v) it.text = v; else { items.splice(pending.edit, 1); selIdx = -1; } snapH(); draw(); }
    } else if (v && pending) { items.push({ t: 'text', x1: pending.p.x, y1: pending.p.y, x2: pending.p.x, y2: pending.p.y, text: v, color, w: pending.w }); snapH(); draw(); }
    pending = null;
  }
  txt.onblur = () => { txt.hidden = true; };

  function key(e) {   // v editoru nesmí proběhnout zkratky nástěnky
    e.stopPropagation();
    if (e.target === txt) { if (e.key === 'Enter') commitText(); else if (e.key === 'Escape') txt.hidden = true; else return; e.preventDefault(); return; }
    const k = e.key.toLowerCase(), m = e.ctrlKey || e.metaKey;
    if (m && k === 'z') e.shiftKey ? redoE() : undoE();
    else if (m && k === 'y') redoE();
    else if (e.key === 'Enter' && sel) cropOk();
    else if ((e.key === 'Delete' || e.key === 'Backspace') && selIdx >= 0 && !['INPUT', 'TEXTAREA'].includes(e.target.tagName)) delSel();
    else if (selIdx >= 0 && e.key.startsWith('Arrow') && !['INPUT', 'TEXTAREA'].includes(e.target.tagName)) {   // posun vybraného objektu šipkami
      const d = e.shiftKey ? 10 : 1, it = items[selIdx], dx = e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0, dy = e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0;
      it.x1 += dx; it.x2 += dx; it.y1 += dy; it.y2 += dy; snapH(); draw();
    }
    else if (e.key === 'Escape') { if (!$('#edins').hidden) insClose(); else if (!$('#edpad').hidden) padClose(); else if (sel) cropNo(); else if (selIdx >= 0) { selIdx = -1; draw(); } else close(); }
    else return;
    e.preventDefault();
  }
  function close() { padClose(); insClose(); ed.hidden = true; txt.hidden = true; document.removeEventListener('keydown', key, true); }

  $('#edcancel').onclick = close;
  // výsledný obrázek (originál + anotace, případně oříznutý) – pro uložení i kopírování
  function renderOut() {
    const full = document.createElement('canvas'); full.width = sceneW(); full.height = sceneH();
    const fg = full.getContext('2d'); fg.translate(pad.l, pad.t); paintScene(fg);
    if (!crop) return full;
    const out = document.createElement('canvas'); out.width = crop.w; out.height = crop.h;
    out.getContext('2d').drawImage(full, crop.x + pad.l, crop.y + pad.t, crop.w, crop.h, 0, 0, crop.w, crop.h); return out;
  }
  $('#edcopy').onclick = async () => {
    try { await api.copyImage(renderOut().toDataURL('image/png')); toast('Obrázek (i s úpravami) je ve schránce'); }
    catch (e) { toast('\u26a0 Kopírování se nepodařilo'); }
  };
  $('#edsave').onclick = async () => {
    if (!items.length && !crop && !hasPad()) { close(); return onSave(null, null); }
    const out = renderOut();
    const name = await api.writePng(out.toDataURL('image/png'));
    close(); onSave(name, { items, crop, pad: hasPad() ? { ...pad } : null });
  };

  // ---------- Plátno: okraj kolem obrázku (souřadnice objektů zůstávají vůči původnímu obrázku) ----------
  const padEl = $('#edpad'), PF = { t: $('#padt'), b: $('#padb'), l: $('#padl'), r: $('#padr') };
  function padClose() { padEl.hidden = true; $('#edcanvasbtn').classList.remove('on'); }
  function padFill() {
    for (const k of 'tbrl') PF[k].value = pad[k]; $('#padcol').value = pad.c;
    padEl.querySelectorAll('.pcol i').forEach(i => i.classList.toggle('on', i.dataset.c === pad.c));
  }
  $('#edcanvasbtn').onclick = () => {
    if (!padEl.hidden) return padClose();
    insClose(); padFill(); padEl.style.position = 'fixed';
    const r = $('#edcanvasbtn').getBoundingClientRect();
    padEl.style.left = Math.max(8, Math.min(innerWidth - 262, r.left)) + 'px'; padEl.style.top = (r.bottom + 6) + 'px';
    padEl.hidden = false; $('#edcanvasbtn').classList.add('on');
  };
  const padRead = () => { const v = k => Math.max(0, Math.min(5000, Math.round(+PF[k].value) || 0)); return { t: v('t'), r: v('r'), b: v('b'), l: v('l'), c: $('#padcol').value }; };
  function padApply(np) {
    const same = ['t', 'r', 'b', 'l', 'c'].every(k => np[k] === pad[k]);
    if (!same) { pad = np; crop = null; sel = null; snapH(); applyView(); }
    padFill(); padClose();
  }
  $('#padall').onclick = () => { const v = PF.t.value; for (const k of 'tbrl') PF[k].value = v; };
  $('#padright').onclick = () => { PF.t.value = PF.b.value = PF.l.value = 0; PF.r.value = 300; };
  $('#padok').onclick = () => padApply(padRead());
  $('#padreset').onclick = () => padApply({ ...ZP(), c: $('#padcol').value });
  $('#padno').onclick = padClose;
  padEl.querySelectorAll('.pcol i').forEach(i => i.onclick = () => { $('#padcol').value = i.dataset.c; padEl.querySelectorAll('.pcol i').forEach(j => j.classList.toggle('on', j === i)); });
  $('#padcol').oninput = e => padEl.querySelectorAll('.pcol i').forEach(j => j.classList.toggle('on', j.dataset.c === e.target.value));


  // ---------- Vložení obrázku do snímku (porovnání vedle sebe; vložený obrázek je součástí exportu) ----------
  async function loadIc(name) {
    if (ICACHE[name]) return ICACHE[name];
    const du = await api.readPng(name), im = new Image();
    await new Promise(r => { im.onload = r; im.onerror = r; im.src = du; });
    return (ICACHE[name] = im);
  }
  async function insertImage(du, place) {
    const name = await api.writePng(du), im = await loadIc(name);
    const ow = im.naturalWidth, oh = im.naturalHeight, iw = img.naturalWidth, ih = img.naturalHeight, gap = 16;
    if (!ow || !oh) throw new Error('prázdný obrázek');
    let x = 0, y = 0, w, h;
    if (place === 'right' || place === 'left') {   // stejná výška jako snímek
      h = ih; w = Math.max(1, Math.round(ow * ih / oh));
      if (place === 'right') { x = iw + pad.r + gap; pad.r += gap + w; } else { x = -pad.l - gap - w; pad.l += gap + w; }
    } else if (place === 'below' || place === 'above') {   // stejná šířka jako snímek
      w = iw; h = Math.max(1, Math.round(oh * iw / ow));
      if (place === 'below') { y = ih + pad.b + gap; pad.b += gap + h; } else { y = -pad.t - gap - h; pad.t += gap + h; }
    } else {   // do obrázku: menší, vpravo dole, přesunutelný
      w = Math.min(ow, Math.round(iw * 0.45)); h = Math.round(oh * w / ow);
      if (h > ih * 0.8) { h = Math.round(ih * 0.8); w = Math.round(ow * h / oh); }
      const m = Math.round(Math.min(iw, ih) * 0.03); x = Math.max(0, iw - w - m); y = Math.max(0, ih - h - m);
    }
    items.push({ t: 'img', file: name, x1: x, y1: y, x2: x + w, y2: y + h, color: '#000000', w: Math.max(2, Math.round(Math.min(iw, ih) / 400)) });
    if (place !== 'over') { crop = null; sel = null; selIdx = -1; }
    snapH();
    if (place === 'over') { tool = 'select'; selectItem(items.length - 1); }
    bar(); applyView();
  }
  const insEl = $('#edins'); let insPlace = 'right';
  function insClose() { insEl.hidden = true; $('#edinsbtn').classList.remove('on'); }
  function insGrid() {
    const cs = (typeof S !== 'undefined' && S.cells ? S.cells : []).filter(c => c && !(curCell && c.id === curCell.id));
    $('#insgrid').innerHTML = cs.length ? cs.map(c => `<img data-f="${c.view || c.file}" src="${url(c.view || c.file)}">`).join('') : '<small>Na nástěnce není další obrázek.</small>';
  }
  $('#edinsbtn').onclick = () => {
    if (!insEl.hidden) return insClose();
    padClose(); insGrid();
    const r = $('#edinsbtn').getBoundingClientRect();
    insEl.style.left = Math.max(8, Math.min(innerWidth - 332, r.left)) + 'px'; insEl.style.top = (r.bottom + 6) + 'px';
    insEl.hidden = false; $('#edinsbtn').classList.add('on');
  };
  const insDo = async getData => {
    try { const du = await getData(); if (!du) return; await insertImage(du, insPlace); $('#edinfo').textContent = ''; insClose(); }
    catch (e) { $('#edinfo').textContent = 'Obrázek se nepodařilo vložit'; }
  };
  $('#insplace').onclick = e => { const v = e.target.dataset && e.target.dataset.v; if (!v) return; insPlace = v; document.querySelectorAll('#insplace button').forEach(b => b.classList.toggle('on', b === e.target)); };
  $('#insgrid').onclick = e => { const f = e.target.dataset && e.target.dataset.f; if (f) insDo(() => api.readPng(f)); };
  $('#insfile').onclick = () => insDo(() => api.pickImageData());
  $('#insclip').onclick = () => insDo(async () => { const du = await api.clipImageData(); if (!du) $('#edinfo').textContent = 'Ve schránce není obrázek.'; return du; });
  $('#insno').onclick = insClose;

  window.openEditor = async (c, cb) => {
    onSave = cb; curCell = c;
    const du = await api.readPng(c.file);
    img = new Image(); await new Promise(r => { img.onload = r; img.src = du; });
    const a = c.ann || { items: [], crop: null };
    items = JSON.parse(JSON.stringify(a.items)); crop = a.crop; pad = a.pad ? { ...ZP(), ...a.pad } : ZP(); padClose(); sel = null; selIdx = -1; drag = null; hist = []; hi = -1; snapH();
    await Promise.all(items.filter(i => i.t === 'img').map(i => loadIc(i.file).catch(() => null)));
    tool = (typeof SET !== 'undefined' && SET && SET.settings && TOOLS.some(t => t[0] === SET.settings.defTool)) ? SET.settings.defTool : 'arrow'; cur = null; custom = null; $('#edinfo').textContent = ''; bar(); ed.hidden = false; applyView();
    document.addEventListener('keydown', key, true);
  };
})();
