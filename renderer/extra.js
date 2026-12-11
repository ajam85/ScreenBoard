const cellFiles = c => [c.file, c.view, ...((c.ann && c.ann.items) || []).filter(i => i.t === 'img').map(i => i.file)].filter(Boolean);
// Koš, detail obrázku (název/poznámka/štítky), porovnání snímků, report
const openModal = s => { $(s).hidden = false; };
document.addEventListener('click', e => {
  const mc = e.target.closest('.mclose'); if (mc) mc.closest('.modal').hidden = true;
  else if (e.target.classList.contains('modal')) e.target.hidden = true;
});

// ---------- Koš ----------
function renderTrash() {
  const t = ALL.trash;
  $('#trgrid').innerHTML = t.length ? t.map((c, i) => `<figure data-i="${i}"><img src="${url(c.view || c.file)}"><div class="cp">${esc(c.title || new Date(c.deleted).toLocaleString(LANG() === 'en' ? 'en-GB' : 'cs'))}<br><small>${esc(c.board || '')}</small></div><div><button data-a="rs">Obnovit</button><button data-a="rm" class="ghost">Smazat</button></div></figure>`).join('') : '<p>Koš je prázdný.</p>';
}
$('#trashb').onclick = () => { renderTrash(); openModal('#trash'); };
$('#trgrid').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const i = +b.closest('figure').dataset.i, c = ALL.trash[i]; if (!c) return;
  if (b.dataset.a === 'rs') {
    pad(); const k = S.cells.slice(0, N()).findIndex(x => !x);
    if (k < 0) return toast('Aktivní nástěnka je plná – uvolni buňku');
    snap(); const { deleted, board, ...r } = c; r.locked = false; S.cells[k] = r; ALL.trash.splice(i, 1); commit(); renderTrash();
  } else if (confirm(T('Smazat obrázek z disku natrvalo?'))) {
    api.deleteFiles(cellFiles(c)); undo.length = 0; ALL.trash.splice(i, 1); persist(); updTrash(); renderTrash();
  }
};
$('#trempty').onclick = () => {
  if (!ALL.trash.length || !confirm(T('Vysypat celý koš? Soubory se smažou z disku natrvalo.'))) return;
  api.deleteFiles(ALL.trash.flatMap(cellFiles)); undo.length = 0; ALL.trash = []; persist(); updTrash(); renderTrash();
};

// ---------- Štítky (seznam se upravuje v Nastavení, u obrázku se jen vybírají) ----------
const TAG_DEFAULTS = [['bug', '#d6453d'], ['OK', '#2f9e4d'], ['blocker', '#8e1b1b'], ['recept', '#2f5d8a']];
const TAG_COLORS = ['#d6453d', '#2f9e4d', '#2f5d8a', '#d99a2b', '#7a4fb3', '#1f8a8a', '#77736b'];
function ensureTags() {   // první spuštění: výchozí štítky + štítky, které už jsou u obrázků použité
  if (!Array.isArray(ALL.tags)) ALL.tags = TAG_DEFAULTS.map(([name, color]) => ({ name, color }));
  const used = new Set(), add = c => c && (c.tags || []).forEach(t => used.add(t));
  ALL.boards.forEach(b => b.cells.forEach(add)); ALL.trash.forEach(add);
  used.forEach(t => { if (!ALL.tags.some(x => x.name === t)) ALL.tags.push({ name: t, color: '#77736b' }); });
}
const tagOf = n => (ALL.tags || []).find(t => t.name === n);
const inkOn = hex => { const v = parseInt(hex.slice(1), 16); return (((v >> 16) * 299 + ((v >> 8) & 255) * 587 + (v & 255) * 114) / 1000) > 150 ? '#111' : '#fff'; };
const chip = n => { const t = tagOf(n); return `<span class="tg"${t ? ` style="background:${t.color};color:${inkOn(t.color)}"` : ''}>${esc(n)}</span>`; };
const eachCell = f => { ALL.boards.forEach(b => b.cells.forEach(c => c && f(c))); ALL.trash.forEach(f); };

// ---------- Detail obrázku ----------
let dcell = null, dsel = new Set();
function renderTagSel() {
  $('#dtagsel').innerHTML = ALL.tags.length
    ? ALL.tags.map(t => `<button type="button" class="tagbtn${dsel.has(t.name) ? ' on' : ''}" data-t="${esc(t.name)}" style="--tc:${t.color};--ti:${inkOn(t.color)}">${esc(t.name)}</button>`).join('')
    : '<small class="hint2">Zatím nejsou žádné štítky – vytvoř je v Nastavení.</small>';
}
function openDetail(c) {
  dcell = c; $('#dtitle').value = c.title || ''; $('#dnote').value = c.note || ''; dsel = new Set(c.tags || []); renderTagSel();
  openModal('#detail'); $('#dtitle').focus();
}
$('#dtagsel').onclick = e => { const b = e.target.closest('.tagbtn'); if (!b) return; const n = b.dataset.t; if (dsel.has(n)) dsel.delete(n); else dsel.add(n); renderTagSel(); };
$('#dtagedit').onclick = () => { $('#detail').hidden = true; openModal('#set'); showSec('tags'); };
$('#dsave').onclick = () => {
  if (!dcell) return; snap();
  dcell.title = $('#dtitle').value.trim(); dcell.note = $('#dnote').value.trim();
  dcell.tags = ALL.tags.map(t => t.name).filter(n => dsel.has(n)).concat([...dsel].filter(n => !tagOf(n)));   // pořadí podle seznamu v Nastavení
  $('#detail').hidden = true; commit();
};

// ---------- Nastavení: správa štítků ----------
function renderTagsPane() {
  const cnt = n => { let k = 0; ALL.boards.forEach(b => b.cells.forEach(c => { if (c && (c.tags || []).includes(n)) k++; })); return k; };
  $('#taglist').innerHTML = ALL.tags.map((t, i) => `<div class="tagrow" data-i="${i}"><input type="color" data-f="color" value="${t.color}"><input type="text" data-f="name" value="${esc(t.name)}" maxlength="30" placeholder="Název štítku"><span class="cnt">Použito: ${cnt(t.name)}×</span><button class="ghost" data-a="del" title="Smazat štítek">${IC.trash}</button></div>`).join('') || '<p class="sdesc">Zatím nejsou žádné štítky.</p>';
}
$('#taglist').addEventListener('change', e => {
  const f = e.target.dataset.f; if (!f) return;
  const i = +e.target.closest('.tagrow').dataset.i, t = ALL.tags[i];
  if (f === 'color') { snap(); t.color = e.target.value; commit(); return renderTagsPane(); }
  const nn = e.target.value.trim();
  if (!nn) { toast('Název štítku nesmí být prázdný'); return renderTagsPane(); }
  if (nn !== t.name && ALL.tags.some((x, k) => k !== i && x.name.toLowerCase() === nn.toLowerCase())) { toast('Štítek s tímto názvem už existuje'); return renderTagsPane(); }
  if (nn === t.name) return;
  snap(); const old = t.name; eachCell(c => { if (c.tags) c.tags = c.tags.map(x => x === old ? nn : x); }); t.name = nn; commit(); renderTagsPane();
});
$('#taglist').addEventListener('click', e => {
  const b = e.target.closest('button[data-a=del]'); if (!b) return;
  const i = +b.closest('.tagrow').dataset.i, t = ALL.tags[i];
  if (!confirm(T('Smazat štítek? Bude odebrán ze všech obrázků.'))) return;
  snap(); eachCell(c => { if (c.tags) c.tags = c.tags.filter(x => x !== t.name); }); ALL.tags.splice(i, 1); commit(); renderTagsPane();
});
$('#tagadd').onclick = () => {
  snap(); const base = LANG() === 'en' ? 'New tag' : 'Nový štítek'; let n = base, k = 2;
  while (ALL.tags.some(t => t.name === n)) n = base + ' ' + k++;
  ALL.tags.push({ name: n, color: TAG_COLORS[ALL.tags.length % TAG_COLORS.length] }); commit(); renderTagsPane();
  const inp = [...document.querySelectorAll('#taglist input[data-f=name]')].pop(); if (inp) { inp.focus(); inp.select(); }
};

// ---------- Porovnání dvou snímků ----------
let CMP = null, cmode = 'ov';
const cvals = { ov: 50, sp: 50, df: 30 }, clbl = { ov: 'Průhlednost', sp: 'Pozice', df: 'Citlivost' };
const loadImg = u => new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = u; });
async function openCompare(a, b) {
  try {
    const [ia, ib] = await Promise.all([api.readPng(a.view || a.file), api.readPng(b.view || b.file)].map(p => p.then(loadImg)));
    const W = Math.min(ia.naturalWidth, 1600), H = Math.round(W * ia.naturalHeight / ia.naturalWidth);
    const mk = im => { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(im, 0, 0, W, H); return c; };
    CMP = { A: mk(ia), B: mk(ib), W, H, diffAspect: Math.abs(ia.naturalWidth / ia.naturalHeight - ib.naturalWidth / ib.naturalHeight) > 0.02, dA: null, dB: null };
    cmode = 'ov'; cmpUi(); openModal('#cmp'); cmpDraw();
  } catch (e) { toast('⚠ Porovnání se nepodařilo načíst'); }
}
function cmpUi() {
  document.querySelectorAll('#cmpmodes button').forEach(b => b.classList.toggle('on', b.dataset.m === cmode));
  $('#cmplbl').textContent = clbl[cmode]; $('#cmprng').value = cvals[cmode];
}
function cmpDraw() {
  if (!CMP) return;
  const cv = $('#cmpc'), g = cv.getContext('2d'), { A, B, W, H } = CMP, v = cvals[cmode];
  cv.width = W; cv.height = H; let info = CMP.diffAspect ? 'Jiný poměr stran – porovnání je přibližné. ' : '';
  g.drawImage(A, 0, 0);
  if (cmode === 'ov') { g.globalAlpha = v / 100; g.drawImage(B, 0, 0); g.globalAlpha = 1; }
  else if (cmode === 'sp') {
    const x = Math.round(W * v / 100);
    g.save(); g.beginPath(); g.rect(0, 0, x, H); g.clip(); g.drawImage(B, 0, 0); g.restore();
    g.fillStyle = '#fff'; g.fillRect(x - 1, 0, 2, H);
  } else {
    CMP.dA = CMP.dA || A.getContext('2d').getImageData(0, 0, W, H); CMP.dB = CMP.dB || B.getContext('2d').getImageData(0, 0, W, H);
    const a = CMP.dA.data, b = CMP.dB.data, o = g.createImageData(W, H), od = o.data, thr = v * 1.5; let n = 0;
    for (let i = 0; i < a.length; i += 4) {
      const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
      if (d > thr) { od[i] = 255; od[i + 1] = 0; od[i + 2] = 60; n++; } else { od[i] = a[i] * .35; od[i + 1] = a[i + 1] * .35; od[i + 2] = a[i + 2] * .35; }
      od[i + 3] = 255;
    }
    g.putImageData(o, 0, 0); info += `Odlišných pixelů: ${(100 * n / (W * H)).toFixed(2)} %`;
  }
  $('#cmpinfo').textContent = info;
}
$('#cmpmodes').onclick = e => { const m = e.target.dataset.m; if (m) { cmode = m; cmpUi(); cmpDraw(); } };
$('#cmprng').oninput = e => { cvals[cmode] = +e.target.value; cmpDraw(); };

// ---------- Report ----------
$('#repb').onclick = () => {
  $('#rtitle').value = 'Report – ' + S.name;
  const html = S.cells.slice(0, N()).map((c, i) => c ? `<label><input type="checkbox" data-i="${i}" checked><img src="${url(c.view || c.file)}"> ${esc(c.title || 'Obrázek ' + (i + 1))}${(c.tags || []).map(chip).join('')}</label>` : '').join('');
  $('#rlist').innerHTML = html || '<p>Nástěnka je prázdná.</p>';
  openModal('#rep');
};
function repItems() {
  const idx = [...document.querySelectorAll('#rlist input:checked')].map(x => +x.dataset.i), cells = idx.map(i => S.cells[i]);
  const useL = $('#rlinks') && $('#rlinks').checked, en = LANG() === 'en';
  const kOf = {}; cells.forEach((c, k) => { kOf[c.id] = k; });
  const edges = [];   // šipky, jejichž oba konce jsou ve vybraných obrázcích
  if (useL) for (const a of S.arrows || []) { const f = kOf[a.from], t = kOf[a.to]; if (f !== undefined && t !== undefined && f !== t) edges.push({ f, t, label: (a.label || '').trim() }); }
  // propojené obrázky se seskupí k sobě (skupina = souvislá množina spojená šipkami)
  const par = cells.map((_, k) => k), find = k => par[k] === k ? k : (par[k] = find(par[k]));
  edges.forEach(e => { par[find(e.f)] = find(e.t); });
  const size = {}; cells.forEach((_, k) => { size[find(k)] = (size[find(k)] || 0) + 1; });
  const order = [], placed = new Set(), gNo = {}; let g = 0;
  cells.forEach((_, k) => {
    if (placed.has(k)) return;
    const root = find(k);
    if (size[root] < 2) { order.push(k); placed.add(k); return; }
    gNo[root] = ++g;
    cells.forEach((__, m) => { if (find(m) === root && !placed.has(m)) { order.push(m); placed.add(m); } });
  });
  const nOf = {}; order.forEach((k, i) => { nOf[k] = i + 1; });
  const titleOf = k => cells[k].title || (en ? 'Step ' : 'Krok ') + nOf[k];
  return order.map((k, i) => {
    const c = cells[k], root = find(k);
    return {
      n: i + 1, title: titleOf(k), note: c.note || '', tags: c.tags || [], file: c.view || c.file,
      group: size[root] >= 2 ? gNo[root] : 0,
      out: edges.filter(e => e.f === k).map(e => ({ n: nOf[e.t], title: titleOf(e.t), label: e.label })),
      in: edges.filter(e => e.t === k).map(e => ({ n: nOf[e.f], title: titleOf(e.f), label: e.label }))
    };
  });
}
const repLinkLines = it => {
  const en = LANG() === 'en', f = l => `${l.n}. ${l.title}${l.label ? ` (${l.label})` : ''}`, o = [];
  if (it.in.length) o.push(`← ${en ? 'Follows from' : 'Navazuje na'}: ${it.in.map(f).join('; ')}`);
  if (it.out.length) o.push(`→ ${en ? 'Leads to' : 'Pokračuje na'}: ${it.out.map(f).join('; ')}`);
  return o;
};
async function doRep(kind) {
  const items = repItems(); if (!items.length) return toast('Vyber alespoň jeden obrázek');
  const title = $('#rtitle').value.trim() || 'Report';
  if (kind === 'txt') {
    const md = `# ${title}\n\n` + items.map(it => `## ${it.n}. ${it.title}\n` + (it.group ? `${LANG() === 'en' ? 'Linked group' : 'Propojená skupina'} ${it.group}\n` : '') + repLinkLines(it).map(x => x + '\n').join('') + (it.tags.length ? `${LANG() === 'en' ? 'Tags' : 'Štítky'}: ${it.tags.join(', ')}\n` : '') + (it.note ? `${it.note}\n` : '') + `${LANG() === 'en' ? 'Attachment' : 'Příloha'}: ${it.file}\n`).join('\n');
    await navigator.clipboard.writeText(md); return toast('Text reportu je ve schránce');
  }
  toast('Připravuji report…');
  const r = await (kind === 'pdf' ? api.reportPdf : api.reportMd)({ title, items });
  toast(r.ok ? '✔ Report uložen' : (r.msg || 'Zrušeno'));
}
$('#rpdf').onclick = () => doRep('pdf'); $('#rmd').onclick = () => doRep('md'); $('#rtxt').onclick = () => doRep('txt');

// ---------- Nastavení: levá navigace po částech ----------
function showSec(id) {
  if (id === 'data') renderDataPane();
  if (id === 'tags') renderTagsPane();
  document.querySelectorAll('.snav button').forEach(b => b.classList.toggle('on', b.dataset.s === id));
  document.querySelectorAll('.spane').forEach(p => p.hidden = p.dataset.s !== id);
}
$('.snav').addEventListener('click', e => { const b = e.target.closest('button'); if (b) showSec(b.dataset.s); });
$('#openimg').onclick = () => api.openFolder();

// ---------- Vložení obrázku ze schránky (Ctrl+V) ----------
document.addEventListener('keydown', async e => {
  if (!((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v')) return;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable) return;   // psaní textu nechat být
  if (document.querySelector('.modal:not([hidden])') || !$('#ed').hidden) return;
  e.preventDefault();
  if (!(await api.pasteImage())) toast('Ve schránce není žádný obrázek');
});

// ---------- Nastavení: data a synchronizace ----------
async function renderDataPane() {
  const i = await api.dataInfo(), when = i.meta ? new Date(i.meta.at).toLocaleString(LANG() === 'en' ? 'en-GB' : 'cs') : '–';
  $('#datainfo').innerHTML = `
    <div class="srow"><div class="sl"><b>Složka s daty</b><small>Tady jsou snímky (složka images) a nástěnka (board.json).</small></div><div class="sc"><input type="text" readonly size="34" value="${esc(i.shared)}" title="${esc(i.shared)}"></div></div>
    <div class="srow"><div class="sl"><b>Režim</b></div><div class="sc"><span class="badge${i.using ? ' ok' : ''}">${i.using ? 'Sdílená složka' : 'Pouze tento počítač'}</span></div></div>
    <div class="srow"><div class="sl"><b>Naposledy uloženo</b><small>počítač a čas</small></div><div class="sc">${i.meta ? esc(i.meta.host) + ' · ' + esc(when) : '–'}</div></div>
    <div class="srow"><div class="sl"><b>Soubory ve složce images</b></div><div class="sc">${i.images}</div></div>
    ${i.missing ? `<p class="note warn"><span>Nastavená sdílená složka není dostupná, používají se data z tohoto počítače:</span> <code>${esc(i.wanted)}</code></p>` : ''}
    ${i.others.length ? `<p class="note warn"><span>Ve složce jsou další kopie nástěnky (nejspíš konfliktní kopie OneDrivu nebo záloha):</span> <code>${i.others.map(esc).join(', ')}</code></p>` : ''}`;
}
$('#datapick').onclick = async () => { const r = await api.dataPick(); if (!r.ok && r.msg) toast('⚠ ' + r.msg); renderDataPane(); };
$('#datareset').onclick = async () => {
  if (!confirm(T('Vrátit se k lokálním datům? Data ze sdílené složky se zkopírují do tohoto počítače a sdílená složka zůstane beze změny.'))) return;
  const r = await api.dataReset(); if (!r.ok && r.msg) toast('⚠ ' + r.msg); renderDataPane();
};
$('#dataopen').onclick = () => api.openData();
