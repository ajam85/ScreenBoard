const { app, BrowserWindow, globalShortcut, desktopCapturer, screen, ipcMain, dialog, shell, clipboard, nativeImage } = require('electron');
const path = require('path'), fs = require('fs');
// Chromium se na Windows někdy nemůže přesunout/vytvořit složku s mezipamětí (přístup odepřen, běží druhá kopie aplikace).
// Mezipaměť proto dáváme do dočasné složky a spouštíme jen jednu instanci.
app.setName('ScreenBoard');
// Vlastní App User Model ID (Windows): bez něj by se aplikace v hlavním panelu řadila pod obecnou identitu „Electron“.
// Musí sedět s appId v package.json (build).
if (process.platform === 'win32') app.setAppUserModelId('com.screenboard.app');
try {   // přejmenování PrintScreen -> ScreenBoard: převzít snímky a nástěnky ze staré složky
  const oldD = path.join(app.getPath('appData'), 'printscreen', 'data'), newD = path.join(app.getPath('userData'), 'data');
  if (!fs.existsSync(newD) && fs.existsSync(oldD)) fs.cpSync(oldD, newD, { recursive: true });
} catch {}
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache');
app.commandLine.appendSwitch('disk-cache-dir', path.join(app.getPath('temp'), 'ScreenBoard-cache'));
if (!app.requestSingleInstanceLock()) app.exit(0);
app.on('second-instance', () => { if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
let win, selWin, pending, settings, shortStatus = {};
const L = (cs, en) => (settings && settings.lang === 'en') ? en : cs;   // texty nativních dialogů a reportů
const os = require('os');
// Lokální data (zkratky, monitor, okno, log) jsou vždy na tomto počítači. Snímky a nástěnka (images, board.json)
// mohou být ve sdílené složce (např. ve OneDrivu), aby se daly používat na dvou počítačích.
const localDir = () => path.join(app.getPath('userData'), 'data');
const sharedDir = () => { const d = settings && settings.sharedDir; return (d && fs.existsSync(d)) ? d : localDir(); };
const imgDir = () => path.join(sharedDir(), 'images');
const boardFile = () => path.join(sharedDir(), 'board.json');
const file = n => path.join(localDir(), n);
const hostName = os.hostname();
const readJson = (n, d) => { try { return JSON.parse(fs.readFileSync(file(n), 'utf8')); } catch { return d; } };
const writeJson = (n, v) => fs.writeFileSync(file(n), JSON.stringify(v, null, 2));
const escH = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const slug = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'report';
// zápis obrázku do schránky (novější verze Electronu mají jiné API než 33)
const putImage = img => { if (typeof clipboard.writeImage === 'function') clipboard.writeImage(img); else clipboard.write({ image: img }); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---- log (soubor log.txt + posledních 200 řádků v paměti pro Diagnostiku)
const logLines = [];
function log(m) {
  const l = new Date().toISOString().slice(11, 19) + ' ' + m;
  logLines.push(l); if (logLines.length > 200) logLines.shift();
  try { fs.appendFileSync(file('log.txt'), l + '\n'); } catch {}
}
function err(m) { log('UPOZORNĚNÍ: ' + m); if (win && !win.isDestroyed()) win.webContents.send('err', m); }
const safe = fn => async (...a) => { try { await fn(...a); } catch (e) { log('CHYBA: ' + (e && e.stack || e)); err('Chyba: ' + (e && e.message || e)); } };

// ---- nástěnka (board.json): bezpečný zápis a hlídání změn z druhého počítače
let lastWriteMs = 0, lastBackup = 0, conflictKey = '';
const boardMtime = () => { try { return fs.statSync(boardFile()).mtimeMs; } catch { return 0; } };
function readBoard() {
  try { const t = fs.readFileSync(boardFile(), 'utf8'); lastWriteMs = boardMtime(); return JSON.parse(t); }
  catch (e) { lastWriteMs = boardMtime(); if (fs.existsSync(boardFile())) err(L('Nástěnku se nepodařilo načíst: ', 'The board could not be read: ') + e.message); return null; }
}
function saveBoard(s) {
  const f = boardFile();
  try {
    const cur = boardMtime();
    if (cur && lastWriteMs && cur > lastWriteMs + 1500) {   // soubor mezitím změnil jiný počítač – jeho verzi si schováme
      const keep = path.join(sharedDir(), `board.external-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
      fs.copyFileSync(f, keep); log('Nástěnku mezitím změnil jiný počítač; jeho verze uložena: ' + keep);
      err(L('Nástěnka byla mezitím změněna na jiném počítači. Jeho verze je uložena jako ', 'The board was changed on another computer in the meantime. Its version was saved as ') + path.basename(keep));
    }
    if (Date.now() - lastBackup > 30 * 60 * 1000 && fs.existsSync(f)) { fs.copyFileSync(f, path.join(sharedDir(), 'board.backup.json')); lastBackup = Date.now(); }
    s._meta = { host: hostName, at: new Date().toISOString() };
    const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(s, null, 2)); fs.renameSync(tmp, f);   // zápis přes dočasný soubor
    lastWriteMs = boardMtime();
  } catch (e) { log('Chyba ukládání nástěnky: ' + e.message); err(L('Nástěnku se nepodařilo uložit: ', 'The board could not be saved: ') + e.message); }
}
const findOthers = () => { try { return fs.readdirSync(sharedDir()).filter(n => /^board.*\.json$/i.test(n) && n !== 'board.json' && n !== 'board.backup.json'); } catch { return []; } };
function checkExternal() {   // při návratu do okna: změnil nástěnku druhý počítač?
  if (!win || win.isDestroyed()) return;
  const cur = boardMtime();
  if (cur && lastWriteMs && cur > lastWriteMs + 1500) win.webContents.send('board-reload', 'external');
  const o = findOthers().filter(n => !n.startsWith('board.external-')), key = o.join('|');
  if (o.length && key !== conflictKey) { conflictKey = key; win.webContents.send('board-conflicts', o); }
}

// Je okno (aspoň z poloviny a s pruhem titulku) vidět na některém z připojených monitorů?
function visibleOnScreens(b) {
  if (!b || ![b.x, b.y, b.width, b.height].every(Number.isFinite) || b.width < 100 || b.height < 100) return false;
  let area = 0, strip = 0;
  for (const d of screen.getAllDisplays()) {
    const a = d.workArea;
    const w = Math.min(b.x + b.width, a.x + a.width) - Math.max(b.x, a.x), h = Math.min(b.y + b.height, a.y + a.height) - Math.max(b.y, a.y);
    if (w > 0 && h > 0) area += w * h;
    if (w > 0 && Math.min(b.y + 40, a.y + a.height) - Math.max(b.y, a.y) > 0) strip = Math.max(strip, w);   // viditelný pruh s titulkem okna
  }
  return area >= 0.5 * b.width * b.height && strip >= 200;
}
// Umístí okno na připojený monitor (vedlejší, jinak primární) a zmenší ho, aby se tam vešlo.
function fitToScreen(b) {
  const prim = screen.getPrimaryDisplay(), d = screen.getAllDisplays().find(x => x.id !== prim.id) || prim, a = d.workArea;
  const width = Math.min((b && b.width > 300 && b.width) || 1200, a.width - 40), height = Math.min((b && b.height > 200 && b.height) || 800, a.height - 40);
  return { x: a.x + Math.round((a.width - width) / 2), y: a.y + Math.round((a.height - height) / 2), width, height };
}
function ensureVisible() {   // po odpojení monitoru nebo změně rozložení vrátit okno na viditelné místo
  if (!win || win.isDestroyed() || win.isMinimized() || win.isFullScreen()) return;
  const b = win.getBounds();
  if (!visibleOnScreens(b)) { win.setBounds(fitToScreen(b)); log('Okno bylo mimo připojené monitory – přesunuto na viditelné místo'); }
}

function createWindow() {
  const saved = readJson('window.json', null);
  const b = visibleOnScreens(saved) ? saved : fitToScreen(saved);   // uložená pozice může být na monitoru, který už není připojen
  win = new BrowserWindow({ ...b, title: 'ScreenBoard', backgroundColor: '#15171c', icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true } });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.on('close', () => writeJson('window.json', win.getNormalBounds()));
  win.on('focus', checkExternal);
  win.webContents.once('did-finish-load', ensureVisible);
}

// ---- nastavení a zkratky
const DEFAULTS = { fullKey: 'CommandOrControl+Shift+S', regKey: 'CommandOrControl+Shift+A', monitor: 'auto', theme: 'light', iconSize: 'auto', copyShot: true, closeGap: true, showCursor: true, defTool: 'arrow', lang: 'cs',
  saveDirs: [{ name: 'Složka 1', path: '', color: '#2f5d8a' }, { name: 'Složka 2', path: '', color: '#3f8f5b' }] };
function applyShortcuts() {
  globalShortcut.unregisterAll();
  const reg = (key, fn, name) => {
    try { shortStatus[name] = globalShortcut.register(key, safe(fn)) && globalShortcut.isRegistered(key); } catch (e) { shortStatus[name] = false; }
    log(`Zkratka ${name} ${key}: ${shortStatus[name] ? 'OK' : 'NEJDE ZAREGISTROVAT (obsazená jinou aplikací?)'}`);
  };
  reg(settings.fullKey, captureFull, 'full');
  reg(settings.regKey, captureRegion, 'region');
}
const settingsInfo = () => ({ settings, status: shortStatus, version: app.getVersion(),
  displays: screen.getAllDisplays().map((d, i) => ({ id: d.id, label: `Monitor ${i + 1}${d.id === screen.getPrimaryDisplay().id ? L(' (primární)', ' (primary)') : ''} – ${d.size.width}×${d.size.height}` })) });

// ---- zachycení monitoru
function pickSource(sources, d) {
  let s = sources.find(x => x.display_id && x.display_id === String(d.id));
  if (s) return { s, how: 'display_id' };
  const ar = d.size.width / d.size.height;   // záloha: podle poměru stran, jinak podle pořadí
  const cand = sources.filter(x => { const z = x.thumbnail.getSize(); return z.width && Math.abs(z.width / z.height - ar) < 0.02; });
  if (cand.length === 1) return { s: cand[0], how: 'poměr stran' };
  const idx = screen.getAllDisplays().findIndex(x => x.id === d.id);
  return { s: sources[idx] || sources[0], how: 'pořadí' };
}
// ---- Kurzor na snímku. desktopCapturer kurzor nezahrnuje, proto se dokresluje ručně.
// Na Windows běží na pozadí malý PowerShell pomocník, který v okamžiku zkratky zjistí skutečný tvar kurzoru (šipka, ručička, I…).
// Když pomocník není k dispozici, nakreslí se obyčejná šipka.
const CUR_PS = String.raw`$ErrorActionPreference = 'Stop'
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public class CurGrab {
  [StructLayout(LayoutKind.Sequential)] struct POINT { public int x; public int y; }
  [StructLayout(LayoutKind.Sequential)] struct CURSORINFO { public int cbSize; public int flags; public IntPtr hCursor; public POINT pt; }
  [StructLayout(LayoutKind.Sequential)] struct ICONINFO { public bool fIcon; public int xHotspot; public int yHotspot; public IntPtr hbmMask; public IntPtr hbmColor; }
  [StructLayout(LayoutKind.Sequential)] struct BITMAP { public int bmType; public int bmWidth; public int bmHeight; public int bmWidthBytes; public short bmPlanes; public short bmBitsPixel; public IntPtr bmBits; }
  [DllImport("user32.dll")] static extern bool GetCursorInfo(ref CURSORINFO ci);
  [DllImport("user32.dll")] static extern bool GetIconInfo(IntPtr h, out ICONINFO ii);
  [DllImport("user32.dll")] static extern bool DrawIconEx(IntPtr hdc, int x, int y, IntPtr h, int w, int hh, int step, IntPtr br, int flags);
  [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr o);
  [DllImport("gdi32.dll")] static extern int GetObject(IntPtr h, int cb, ref BITMAP bm);
  static byte[] Render(IntPtr hc, int w, int h, int fill) {
    using (Bitmap bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb)) {
      using (Graphics g = Graphics.FromImage(bmp)) {
        g.Clear(Color.FromArgb(255, fill, fill, fill));
        IntPtr dc = g.GetHdc();
        try { DrawIconEx(dc, 0, 0, hc, w, h, 0, IntPtr.Zero, 3); } finally { g.ReleaseHdc(dc); }
      }
      BitmapData bd = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
      byte[] r = new byte[w * h * 4];
      Marshal.Copy(bd.Scan0, r, 0, r.Length);
      bmp.UnlockBits(bd);
      return r;
    }
  }
  public static string Grab() {
    CURSORINFO ci = new CURSORINFO();
    ci.cbSize = Marshal.SizeOf(typeof(CURSORINFO));
    if (!GetCursorInfo(ref ci) || (ci.flags & 1) == 0 || ci.hCursor == IntPtr.Zero) return "{\"show\":false}";
    ICONINFO ii;
    if (!GetIconInfo(ci.hCursor, out ii)) return "{\"show\":false,\"err\":\"GetIconInfo\"}";
    try {
      int w = 0, h = 0;
      BITMAP bm = new BITMAP();
      if (ii.hbmColor != IntPtr.Zero && GetObject(ii.hbmColor, Marshal.SizeOf(typeof(BITMAP)), ref bm) != 0) { w = bm.bmWidth; h = bm.bmHeight; }
      else if (GetObject(ii.hbmMask, Marshal.SizeOf(typeof(BITMAP)), ref bm) != 0) { w = bm.bmWidth; h = bm.bmHeight / 2; }
      if (w <= 0 || h <= 0 || w > 512 || h > 512) return "{\"show\":false,\"err\":\"size\"}";
      byte[] onBlack = Render(ci.hCursor, w, h, 0), onWhite = Render(ci.hCursor, w, h, 255);
      byte[] o = new byte[w * h * 4];
      for (int i = 0; i < w * h; i++) {
        int p = i * 4;
        int diff = ((onWhite[p] - onBlack[p]) + (onWhite[p + 1] - onBlack[p + 1]) + (onWhite[p + 2] - onBlack[p + 2])) / 3;
        int a = 255 - diff;
        if (a <= 0) continue;
        if (a > 255) { o[p + 3] = 255; continue; }
        for (int k = 0; k < 3; k++) o[p + k] = (byte)Math.Min(255, onBlack[p + k] * 255 / a);
        o[p + 3] = (byte)a;
      }
      return "{\"show\":true,\"hx\":" + ii.xHotspot + ",\"hy\":" + ii.yHotspot + ",\"w\":" + w + ",\"h\":" + h + ",\"bgra\":\"" + Convert.ToBase64String(o) + "\"}";
    } finally {
      if (ii.hbmMask != IntPtr.Zero) DeleteObject(ii.hbmMask);
      if (ii.hbmColor != IntPtr.Zero) DeleteObject(ii.hbmColor);
    }
  }
}
'@
[Console]::Out.WriteLine('READY'); [Console]::Out.Flush()
while ($true) {
  $l = [Console]::In.ReadLine()
  if ($null -eq $l) { break }
  try { $r = [CurGrab]::Grab() } catch { $r = '{"show":false,"err":"' + ($_.Exception.Message -replace '[^A-Za-z0-9 .:_-]', ' ') + '"}' }
  [Console]::Out.WriteLine($r); [Console]::Out.Flush()
}
`;
let curH = null, curReady = false, curWait = null, curBuf = '';
function startCursorHelper() {
  if (process.platform !== 'win32' || curH) return;
  try {
    const f = path.join(os.tmpdir(), 'screenboard-cursor.ps1');
    fs.writeFileSync(f, CUR_PS, 'utf8');
    const t0 = Date.now();
    curH = require('child_process').spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', f], { windowsHide: true });
    const h = curH;
    h.stdout.on('data', d => {
      curBuf += d.toString('utf8'); let i;
      while ((i = curBuf.indexOf('\n')) >= 0) {
        const line = curBuf.slice(0, i).trim(); curBuf = curBuf.slice(i + 1);
        if (line === 'READY') { curReady = true; log(`Pomocník pro kurzor připraven (${Date.now() - t0} ms)`); }
        else if (line && curWait) { const w = curWait; curWait = null; w(line); }
      }
    });
    h.stderr.on('data', d => log('Pomocník pro kurzor – chyba: ' + d.toString('utf8').replace(/\s+/g, ' ').slice(0, 300)));
    const gone = why => { if (curH === h) { curH = null; curReady = false; log('Pomocník pro kurzor skončil: ' + why); if (curWait) { const w = curWait; curWait = null; w(null); } } };
    h.on('error', e => gone(e.message)); h.on('exit', c => gone('kód ' + c));
  } catch (e) { log('Pomocník pro kurzor se nespustil: ' + e.message); curH = null; }
}
function stopCursorHelper() { try { if (curH) curH.kill(); } catch (e) { } curH = null; curReady = false; }
function cursorSprite() {   // → { show, hx, hy, w, h, bgra(Buffer) } nebo null (pomocník nedostupný)
  return new Promise(res => {
    if (process.platform !== 'win32') return res(null);
    if (!curH) { startCursorHelper(); return res(null); }
    if (!curReady) return res(null);
    const done = line => { clearTimeout(t); try { const j = line && JSON.parse(line); if (j && j.err) log('Kurzor: ' + j.err); if (j && j.show) j.bgra = Buffer.from(j.bgra, 'base64'); res(j); } catch (e) { res(null); } };
    const t = setTimeout(() => { if (curWait === done) curWait = null; log('Pomocník pro kurzor neodpověděl'); res(null); }, 700);
    curWait = done; curH.stdin.write('g\n');
  });
}
// img = snímek, d = displej, pt = poloha myši (DIP) v okamžiku zkratky, spr = tvar kurzoru z pomocníka (nebo null → šipka)
function drawCursor(img, d, pt, spr) {
  try {
    if (spr && spr.show === false) { log('Kurzor je skrytý – nedokreslen'); return img; }
    const p = pt || screen.getCursorScreenPoint(), b = d.bounds;
    if (p.x < b.x || p.y < b.y || p.x >= b.x + b.width || p.y >= b.y + b.height) { log('Kurzor je mimo snímaný displej – nedokreslen'); return img; }
    const { width: W, height: H } = img.getSize();
    const s = W / b.width, cx = (p.x - b.x) * s, cy = (p.y - b.y) * s;
    const buf = Buffer.from(img.toBitmap());
    if (spr && spr.show) {   // skutečný kurzor (BGRA, nepředmnožená průhlednost)
      const sc = W / (d.size.width * (d.scaleFactor || 1)), ox = Math.round(cx - spr.hx * sc), oy = Math.round(cy - spr.hy * sc);
      const sw = spr.w, sh = spr.h, src = spr.bgra;
      const tex = (x, y, c) => src[(Math.max(0, Math.min(sh - 1, y)) * sw + Math.max(0, Math.min(sw - 1, x))) * 4 + c];
      for (let py = oy; py < oy + Math.ceil(sh * sc); py++) for (let px = ox; px < ox + Math.ceil(sw * sc); px++) {
        if (px < 0 || py < 0 || px >= W || py >= H) continue;
        const u = (px - ox + .5) / sc - .5, v = (py - oy + .5) / sc - .5, x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0;
        const smp = c => (tex(x0, y0, c) * (1 - fx) + tex(x0 + 1, y0, c) * fx) * (1 - fy) + (tex(x0, y0 + 1, c) * (1 - fx) + tex(x0 + 1, y0 + 1, c) * fx) * fy;
        const a = smp(3) / 255; if (a <= 0) continue;
        const o = (py * W + px) * 4;
        for (let c = 0; c < 3; c++) buf[o + c] = Math.round(smp(c) * a + buf[o + c] * (1 - a));
        buf[o + 3] = 255;
      }
      return nativeImage.createFromBitmap(buf, { width: W, height: H });
    }
    // záloha: obyčejná šipka
    const poly = [[0, 0], [0, 16.5], [4.2, 12.8], [7, 19], [9.6, 17.9], [6.9, 11.8], [12, 11.8]].map(([x, y]) => [x * s, y * s]);
    const ow = Math.max(1, 1.2 * s);
    const inside = (x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
    const dist = (x, y) => { let m = 1e9; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[j], [bx, by] = poly[i]; const dx = bx - ax, dy = by - ay; let t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy); t = Math.max(0, Math.min(1, t)); m = Math.min(m, Math.hypot(x - ax - t * dx, y - ay - t * dy)); } return m; };
    const x0 = Math.floor(cx - ow), y0 = Math.floor(cy - ow), x1 = Math.ceil(cx + 12 * s + ow), y1 = Math.ceil(cy + 19 * s + ow), N = 4;
    for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
      if (px < 0 || py < 0 || px >= W || py >= H) continue;
      let w = 0, k = 0;
      for (let sy = 0; sy < N; sy++) for (let sx = 0; sx < N; sx++) {
        const x = px - cx + (sx + .5) / N, y = py - cy + (sy + .5) / N;
        if (inside(x, y)) w++; else if (dist(x, y) <= ow) k++;
      }
      const a = (w + k) / (N * N); if (!a) continue;
      const col = 255 * w / (w + k), o = (py * W + px) * 4;   // BGRA
      for (let c = 0; c < 3; c++) buf[o + c] = Math.round(col * a + buf[o + c] * (1 - a));
      buf[o + 3] = 255;
    }
    return nativeImage.createFromBitmap(buf, { width: W, height: H });
  } catch (e) { log('Dokreslení kurzoru selhalo: ' + e.message); return img; }
}
async function grab() {
  const cursorPt = screen.getCursorScreenPoint(), wantCursor = settings.showCursor !== false, spr = wantCursor ? await cursorSprite() : null;
  const all = screen.getAllDisplays();
  let d = settings.monitor !== 'auto' && all.find(x => String(x.id) === String(settings.monitor));
  if (!d) d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  log(`Snímám displej ${d.id} (${d.size.width}x${d.size.height}, měřítko ${d.scaleFactor})`);
  for (const k of [1, 0.5]) for (let t = 0; t < 2; t++) {
    const sf = (d.scaleFactor || 1) * k;
    const sources = await desktopCapturer.getSources({ types: ['screen'],
      thumbnailSize: { width: Math.round(d.size.width * sf), height: Math.round(d.size.height * sf) } });
    const { s, how } = pickSource(sources, d);
    if (s && !s.thumbnail.isEmpty()) { const z = s.thumbnail.getSize(); log(`OK zdroj ${s.id} (${how}), ${z.width}x${z.height}`); return { d, img: wantCursor ? drawCursor(s.thumbnail, d, cursorPt, spr) : s.thumbnail }; }
    log(`Prázdný snímek (zdrojů ${sources.length}, měřítko ${k}, pokus ${t + 1})`);
    await sleep(200);
  }
  err('Snímek obrazovky se nepodařilo pořídit – otevři Nastavení → Diagnostika');
  return null;
}
function saveShot(img) {
  if (img.isEmpty()) return err('Snímek je prázdný');
  const name = `shot-${Date.now()}.png`;
  fs.writeFileSync(path.join(imgDir(), name), img.toPNG());
  log('Uloženo ' + name);
  if (settings.copyShot !== false) { try { putImage(img); log('Snímek zkopírován do schránky'); } catch (e) { log('Kopie do schránky selhala: ' + e.message); } }
  if (win && !win.isDestroyed()) win.webContents.send('shot', name);
}
async function captureFull() { const g = await grab(); if (g) saveShot(g.img); }

// ---- výřez: zamrazí monitor a nechá myší označit oblast
async function captureRegion() {
  if (selWin) return;
  const g = await grab(); if (!g) return;
  pending = g;
  const b = g.d.bounds;
  selWin = new BrowserWindow({ show: false, x: b.x, y: b.y, width: b.width, height: b.height, frame: false, resizable: false,
    movable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, backgroundColor: '#000',
    webPreferences: { preload: path.join(__dirname, 'preload-sel.js'), contextIsolation: true } });
  selWin.setAlwaysOnTop(true, 'screen-saver');
  selWin.webContents.on('preload-error', (e, p, er) => log('Chyba preload výběru: ' + er));
  selWin.webContents.on('did-fail-load', (e, c, desc) => log('Výběr se nenačetl: ' + desc));
  selWin.on('closed', () => { selWin = null; pending = null; });
  selWin.loadFile(path.join(__dirname, 'renderer', 'selector.html'), { query: { lang: (settings && settings.lang) || 'cs' } });
  setTimeout(() => { if (selWin && !selWin.isVisible()) { selWin.close(); err('Výběr oblasti se nepodařilo zobrazit – otevři Nastavení → Diagnostika'); } }, 5000);
}

app.whenReady().then(() => {
  fs.mkdirSync(localDir(), { recursive: true });
  try { fs.writeFileSync(file('log.txt'), ''); } catch {}
  settings = { ...DEFAULTS, ...readJson('settings.json', {}) };
  if (settings.showCursor !== false) startCursorHelper();
  try { fs.mkdirSync(imgDir(), { recursive: true }); } catch (e) { log('Složku s obrázky se nepodařilo vytvořit: ' + e.message); }
  ipcMain.on('dir', e => { e.returnValue = imgDir(); });
  ipcMain.handle('load', () => readBoard());
  ipcMain.on('save', (_, s) => saveBoard(s));
  ipcMain.on('capture', safe(captureFull));
  ipcMain.on('capture-region', safe(captureRegion));
  ipcMain.on('open-folder', () => shell.openPath(imgDir()));
  ipcMain.handle('settings-get', () => settingsInfo());
  ipcMain.handle('settings-set', (_, s) => { settings = { ...settings, ...s }; writeJson('settings.json', settings); applyShortcuts(); return settingsInfo(); });
  ipcMain.handle('diag', async () => {
    const all = screen.getAllDisplays();
    const L = [`ScreenBoard ${app.getVersion()} · Electron ${process.versions.electron} · ${process.platform}`,
      'Nastavení: ' + JSON.stringify(settings), 'Stav zkratek: ' + JSON.stringify(shortStatus), 'Kurzor: ' + JSON.stringify(screen.getCursorScreenPoint())];
    all.forEach(d => L.push(`Displej ${d.id}: ${d.size.width}x${d.size.height} na ${d.bounds.x},${d.bounds.y}, měřítko ${d.scaleFactor}${d.id === screen.getPrimaryDisplay().id ? ' (primární)' : ''}`));
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 320, height: 200 } });
    const thumbs = sources.map(s => {
      const z = s.thumbnail.getSize();
      L.push(`Zdroj ${s.id} „${s.name}“ display_id="${s.display_id}" náhled ${z.width}x${z.height}${s.thumbnail.isEmpty() ? ' PRÁZDNÝ' : ''}`);
      return { label: `${s.name} (display_id ${s.display_id || '—'})`, url: s.thumbnail.isEmpty() ? '' : s.thumbnail.toDataURL() };
    });
    L.push('--- log ---', ...logLines.slice(-40));
    return { text: L.join('\n'), thumbs };
  });
  ipcMain.handle('delete-files', (_, names) => { for (const n of names) { try { fs.unlinkSync(path.join(imgDir(), path.basename(n))); } catch {} } log('Smazáno souborů: ' + names.length); });
  const GC = ['#2563eb', '#d97706', '#059669', '#9333ea', '#dc2626', '#0891b2'];
  const lnk = l => `${l.n}. ${l.title}${l.label ? ' (' + l.label + ')' : ''}`;
  const linkLines = it => { const o = []; if (it.in && it.in.length) o.push(`← ${L('Navazuje na', 'Follows from')}: ${it.in.map(lnk).join('; ')}`); if (it.out && it.out.length) o.push(`→ ${L('Pokračuje na', 'Leads to')}: ${it.out.map(lnk).join('; ')}`); return o; };
  const groupEdges = (items, g) => items.filter(it => it.group === g).flatMap(it => (it.out || []).map(l => `${it.n} → ${l.n}${l.label ? ' (' + l.label + ')' : ''}`)).join(', ');
  ipcMain.handle('report-pdf', async (_, { title, items }) => {
    try {
      const tg = t => t.map(x => `<span class="tg">${escH(x)}</span>`).join('');
      const html = `<!doctype html><meta charset="utf-8"><style>body{font:13px sans-serif;margin:0;color:#111}h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:0 0 4px}img{max-width:100%;border:1px solid #ccc}.tg{background:#e4ecfd;border-radius:3px;padding:1px 6px;margin-right:4px;font-size:11px}section{break-inside:avoid;margin:0 0 16px}.grp{border-left:4px solid;padding-left:10px;margin:0 0 18px}.gh{font-size:12px;font-weight:600;margin:0 0 8px}.gb{color:#fff;border-radius:3px;padding:1px 6px;font-size:11px;font-weight:600;margin-left:6px}.cn{text-align:center;font-size:13px;color:#555;margin:-6px 0 8px}.lk{font-size:12px;color:#333;margin:2px 0}</style><h1>${escH(title)}</h1><p>${new Date().toLocaleString(L('cs', 'en-GB'))}</p>` +
        (() => {
          let out = '', cur = 0, prev = null;
          for (const it of items) {
            const col = GC[((it.group || 1) - 1) % GC.length];
            if (it.group !== cur) { if (cur) out += '</div>'; cur = it.group; prev = null; if (cur) out += `<div class="grp" style="border-color:${col}"><div class="gh" style="color:${col}">${L('Propojená skupina', 'Linked group')} ${cur}: ${escH(groupEdges(items, cur))}</div>`; }
            if (prev && cur) { const fw = (prev.out || []).find(l => l.n === it.n), bw = (it.out || []).find(l => l.n === prev.n); if (fw || bw) out += `<div class="cn">${fw ? '↓' : '↑'} ${escH((fw || bw).label || '')}</div>`; }
            out += `<section><h2>${it.n}. ${escH(it.title)}${it.group ? `<span class="gb" style="background:${col}">${L('Skupina', 'Group')} ${it.group}</span>` : ''}</h2>${linkLines(it).map(x => `<div class="lk">${escH(x)}</div>`).join('')}${tg(it.tags)}${it.note ? `<p>${escH(it.note).replace(/\\n/g, '<br>')}</p>` : ''}<img src="data:image/png;base64,${fs.readFileSync(path.join(imgDir(), path.basename(it.file))).toString('base64')}"></section>`;
            prev = it;
          }
          return out + (cur ? '</div>' : '');
        })();
      const tmp = file('report-tmp.html'); fs.writeFileSync(tmp, html);
      const w = new BrowserWindow({ show: false }); await w.loadFile(tmp);
      const pdf = await w.webContents.printToPDF({ pageSize: 'A4', printBackground: true }); w.close();
      const r = await dialog.showSaveDialog(win, { defaultPath: slug(title) + '.pdf', filters: [{ name: 'PDF', extensions: ['pdf'] }] });
      if (r.canceled || !r.filePath) return { ok: false };
      fs.writeFileSync(r.filePath, pdf); shell.showItemInFolder(r.filePath); return { ok: true };
    } catch (e) { log('Chyba reportu PDF: ' + e.stack); return { ok: false, msg: 'Report se nepodařilo vytvořit: ' + e.message }; }
  });
  ipcMain.handle('report-md', async (_, { title, items }) => {
    try {
      const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'], title: L('Kam uložit report', 'Where to save the report') });
      if (r.canceled || !r.filePaths[0]) return { ok: false };
      const out = path.join(r.filePaths[0], slug(title) + '-' + new Date().toISOString().slice(0, 10)); fs.mkdirSync(out, { recursive: true });
      let md = `# ${title}\n\n_${new Date().toLocaleString(L('cs', 'en-GB'))}_\n\n`;
      let curG = 0;
      for (const it of items) {
        if (it.group && it.group !== curG) md += `> **${L('Propojená skupina', 'Linked group')} ${it.group}:** ${groupEdges(items, it.group)}\n\n`;
        curG = it.group;
        const fn = `${String(it.n).padStart(2, '0')}-${slug(it.title)}.png`;
        fs.copyFileSync(path.join(imgDir(), path.basename(it.file)), path.join(out, fn));
        md += `## ${it.n}. ${it.title}\n\n` + (linkLines(it).length ? linkLines(it).map(x => x + '  ').join('\n') + '\n\n' : '') + (it.tags.length ? `${L('Štítky', 'Tags')}: ${it.tags.join(', ')}\n\n` : '') + (it.note ? it.note + '\n\n' : '') + `![${it.title}](${fn})\n\n`;
      }
      fs.writeFileSync(path.join(out, 'report.md'), md); shell.openPath(out); return { ok: true };
    } catch (e) { log('Chyba reportu MD: ' + e.stack); return { ok: false, msg: 'Report se nepodařilo vytvořit: ' + e.message }; }
  });
  ipcMain.handle('pick-image-data', async () => {   // editor: obrázek ze souboru pro vložení do snímku
    const r = await dialog.showOpenDialog(win, { title: L('Vložit obrázek ze souboru', 'Add image from file'), properties: ['openFile'], filters: [{ name: L('Obrázky (PNG, JPG)', 'Images (PNG, JPG)'), extensions: ['png', 'jpg', 'jpeg'] }] });
    if (r.canceled || !r.filePaths[0]) return null;
    const im = nativeImage.createFromPath(r.filePaths[0]);
    if (im.isEmpty()) { err(L('Soubor nelze načíst: ', 'Cannot read file: ') + path.basename(r.filePaths[0])); return null; }
    return 'data:image/png;base64,' + im.toPNG().toString('base64');
  });
  ipcMain.handle('clip-image-data', () => {   // editor: obrázek ze schránky pro vložení do snímku
    const im = clipboard.readImage(); if (im.isEmpty()) return null;
    return 'data:image/png;base64,' + im.toPNG().toString('base64');
  });
  ipcMain.handle('import-files', async () => {   // ikona složky v galerii: vložit obrázky ze souboru
    const r = await dialog.showOpenDialog(win, { title: L('Vložit obrázek ze souboru', 'Add image from file'), properties: ['openFile', 'multiSelections'], filters: [{ name: L('Obrázky (PNG, JPG)', 'Images (PNG, JPG)'), extensions: ['png', 'jpg', 'jpeg'] }] });
    if (r.canceled) return 0;
    let n = 0;
    for (const f of r.filePaths) {
      const img = nativeImage.createFromPath(f);
      if (img.isEmpty()) { err(L('Soubor nelze načíst: ', 'Cannot read file: ') + path.basename(f)); continue; }
      const name = `import-${Date.now()}-${n}.png`; fs.writeFileSync(path.join(imgDir(), name), img.toPNG());
      log('Vloženo ze souboru: ' + f); if (win && !win.isDestroyed()) win.webContents.send('shot', name);
      n++; await sleep(40);
    }
    return n;
  });
  ipcMain.handle('paste-image', () => {   // Ctrl+V v galerii: obrázek ze schránky -> nový snímek v nástěnce
    try {
      const img = clipboard.readImage();
      if (!img || img.isEmpty()) return false;
      const name = `paste-${Date.now()}.png`; fs.writeFileSync(path.join(imgDir(), name), img.toPNG());
      const z = img.getSize(); log(`Vloženo ze schránky: ${name} (${z.width}x${z.height})`);
      if (win && !win.isDestroyed()) win.webContents.send('shot', name);
      return true;
    } catch (e) { log('Chyba vložení ze schránky: ' + e.message); err('Vložení ze schránky se nepodařilo: ' + e.message); return false; }
  });
  ipcMain.handle('copy-image', (_, du) => { putImage(nativeImage.createFromDataURL(du)); log('Obrázek (z editoru) zkopírován do schránky'); return true; });
  ipcMain.handle('copy-file', (_, name) => {
    const img = nativeImage.createFromPath(path.join(imgDir(), path.basename(name)));
    if (img.isEmpty()) return false; putImage(img); log('Obrázek zkopírován do schránky: ' + name); return true;
  });
  ipcMain.handle('pick-dir', async () => {
    const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'], title: L('Vyber složku pro ukládání obrázků', 'Choose a folder for saving images') });
    return r.canceled ? null : r.filePaths[0];
  });
  ipcMain.handle('save-to', (_, name, dir, title) => {
    try {
      if (!dir || !fs.existsSync(dir)) return { ok: false, msg: 'Složka neexistuje – vyber ji znovu v Nastavení' };
      const base = title ? slug(title) : 'ScreenBoard-' + new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
      let fn = base + '.png', n = 1; while (fs.existsSync(path.join(dir, fn))) fn = `${base}-${n++}.png`;
      fs.copyFileSync(path.join(imgDir(), path.basename(name)), path.join(dir, fn)); log('Uloženo do složky: ' + path.join(dir, fn));
      return { ok: true, name: fn };
    } catch (e) { log('Chyba ukládání do složky: ' + e.message); return { ok: false, msg: 'Uložení se nepodařilo: ' + e.message }; }
  });
  ipcMain.handle('save-as', async (_, name) => {
    const src = path.join(imgDir(), path.basename(name));
    const r = await dialog.showSaveDialog(win, { defaultPath: path.basename(name), filters: [{ name: 'PNG', extensions: ['png'] }] });
    if (!r.canceled && r.filePath) { fs.copyFileSync(src, r.filePath); return true; }
    return false;
  });
  ipcMain.handle('read-png', (_, n) => 'data:image/png;base64,' + fs.readFileSync(path.join(imgDir(), path.basename(n))).toString('base64'));
  ipcMain.handle('write-png', (_, du) => { const name = `edit-${Date.now()}.png`; fs.writeFileSync(path.join(imgDir(), name), Buffer.from(du.split(',')[1], 'base64')); return name; });
  ipcMain.handle('sel-get', () => pending ? 'data:image/jpeg;base64,' + pending.img.toJPEG(92).toString('base64') : null);
  ipcMain.on('sel-ready', () => {
    if (!selWin || !pending) return;
    const b = pending.d.bounds;
    selWin.setBounds(b); selWin.show(); selWin.setBounds(b); selWin.focus();   // dvakrát: Windows při různém DPI poprvé nastaví špatnou velikost
    log(`Výběr zobrazen na ${b.x},${b.y} ${b.width}x${b.height}`);
  });
  ipcMain.on('sel-fail', () => { if (selWin) selWin.close(); err('Snímek pro výběr se nepodařilo načíst'); });
  ipcMain.on('sel-done', safe((_, r, v, why) => {
    const p = pending;
    if (selWin) selWin.close();
    if (!p || !r || !v) return log('Výběr zrušen: ' + (why || 'neznámý důvod'));
    const { width: W, height: H } = p.img.getSize();
    const kx = W / v.w, ky = H / v.h;   // poměr podle skutečné velikosti okna, nezávisí na DPI
    const x = Math.max(0, Math.min(W - 1, Math.round(r.x * kx))), y = Math.max(0, Math.min(H - 1, Math.round(r.y * ky)));
    const w = Math.max(1, Math.min(W - x, Math.round(r.w * kx))), h = Math.max(1, Math.min(H - y, Math.round(r.h * ky)));
    log(`Výřez ${w}x${h} z ${W}x${H}`);
    saveShot(p.img.crop({ x, y, width: w, height: h }));
  }));
  ipcMain.handle('data-info', () => {
    let meta = null, images = 0;
    try { meta = JSON.parse(fs.readFileSync(boardFile(), 'utf8'))._meta || null; } catch {}
    try { images = fs.readdirSync(imgDir()).length; } catch {}
    return { local: localDir(), shared: sharedDir(), using: sharedDir() !== localDir(), wanted: (settings && settings.sharedDir) || '', missing: !!(settings.sharedDir && !fs.existsSync(settings.sharedDir)), host: hostName, meta, others: findOthers(), images };
  });
  ipcMain.handle('open-data', () => shell.openPath(sharedDir()));
  ipcMain.handle('data-pick', async () => {   // výběr sdílené složky, přenos dat
    const r = await dialog.showOpenDialog(win, { title: L('Vyber složku pro sdílená data (např. ve OneDrivu)', 'Choose a folder for shared data (e.g. in OneDrive)'), properties: ['openDirectory', 'createDirectory'] });
    if (r.canceled || !r.filePaths[0]) return { ok: false, cancelled: true };
    const target = r.filePaths[0], cur = sharedDir();
    if (path.resolve(target).toLowerCase() === path.resolve(cur).toLowerCase()) return { ok: false, msg: L('Tato složka se už používá.', 'This folder is already in use.') };
    try {
      const hasBoard = fs.existsSync(path.join(target, 'board.json'));
      let adopt = false;
      if (hasBoard) {
        const m = await dialog.showMessageBox(win, { type: 'question', title: 'ScreenBoard', defaultId: 0, cancelId: 2,
          buttons: [L('Použít data ze složky', 'Use the data in the folder'), L('Přepsat daty z tohoto počítače', 'Overwrite with this computer\'s data'), L('Zrušit', 'Cancel')],
          message: L('Ve vybrané složce už jsou data ScreenBoardu (například z druhého počítače).', 'The selected folder already contains ScreenBoard data (for example from your other computer).'),
          detail: L('„Použít data ze složky“ načte nástěnku z této složky; nástěnka z tohoto počítače zůstane ve staré složce nedotčená. „Přepsat“ nahradí nástěnku ve složce nástěnkou z tohoto počítače.', '“Use the data in the folder” loads the board from that folder; this computer\'s board stays untouched in the old folder. “Overwrite” replaces the board in the folder with this computer\'s board.') });
        if (m.response === 2) return { ok: false, cancelled: true };
        adopt = m.response === 0;
      }
      fs.mkdirSync(path.join(target, 'images'), { recursive: true });
      if (!adopt) {
        await fs.promises.cp(imgDir(), path.join(target, 'images'), { recursive: true, force: false, errorOnExist: false });
        if (hasBoard) fs.copyFileSync(path.join(target, 'board.json'), path.join(target, 'board.replaced-' + Date.now() + '.json'));
        if (fs.existsSync(boardFile())) fs.copyFileSync(boardFile(), path.join(target, 'board.json'));
      }
      settings.sharedDir = target; writeJson('settings.json', settings); lastWriteMs = boardMtime(); lastBackup = 0;
      log('Sdílená složka: ' + target + (adopt ? ' (použita existující data)' : ' (data přenesena)'));
      if (win && !win.isDestroyed()) win.webContents.send('board-reload', 'folder');
      return { ok: true };
    } catch (e) { log('Chyba výběru sdílené složky: ' + e.message); return { ok: false, msg: e.message }; }
  });
  ipcMain.handle('data-reset', async () => {   // zpět na lokální data (data ze sdílené složky se zkopírují sem)
    if (!settings.sharedDir) return { ok: false };
    try {
      const from = sharedDir(), to = localDir();
      if (from !== to) {
        fs.mkdirSync(path.join(to, 'images'), { recursive: true });
        await fs.promises.cp(path.join(from, 'images'), path.join(to, 'images'), { recursive: true, force: false, errorOnExist: false });
        if (fs.existsSync(path.join(from, 'board.json'))) fs.copyFileSync(path.join(from, 'board.json'), path.join(to, 'board.json'));
      }
      settings.sharedDir = ''; writeJson('settings.json', settings); lastWriteMs = boardMtime();
      if (win && !win.isDestroyed()) win.webContents.send('board-reload', 'folder');
      return { ok: true };
    } catch (e) { return { ok: false, msg: e.message }; }
  });
  createWindow();
  screen.on('display-removed', ensureVisible); screen.on('display-metrics-changed', ensureVisible);
  applyShortcuts();
  win.webContents.once('did-finish-load', () => setTimeout(() => {
    if (settings.sharedDir && !fs.existsSync(settings.sharedDir)) err(L('Sdílená složka s daty není dostupná – používají se data z tohoto počítače. Zkontrolujte OneDrive.', 'The shared data folder is not available – this computer\'s data is used. Please check OneDrive.'));
    checkExternal();
  }, 2000));
});
app.on('will-quit', () => { globalShortcut.unregisterAll(); stopCursorHelper(); });
app.on('window-all-closed', () => app.quit());
