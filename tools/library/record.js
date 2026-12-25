// Libreria dei media: registra le scene vere dell'app, coi loro suoni. Uso: node tools/library/record.js <cartella> [scena ...]   (senza scene: tutte, 4 alla volta)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http'), { spawnSync, spawn } = require('child_process');
const ROOT = path.join(__dirname, '../..'), OUT = path.resolve(process.argv[2]), FPS = 30;
const scene = (name, tap) => ({ start: n => Magpie.play(n), arg: name, tap });
const LIST = {
  avvio: { splash: true }, ladra: scene('steal'), passeggiata: scene('stroll'), 'passeggiata-tocco': scene('stroll', 80), regalo: scene('gift'), 'regalo-tocco': scene('gift', 235), fuga: scene('steal', 150),
  pisolino: scene('nap'), 'pisolino-tocco': scene('nap', 300), specchio: scene('mirror'), bagnetto: scene('bath'), 'bagnetto-tocco': scene('bath', 130),
  'ciao-1': { hello: 1 }, 'ciao-2': { hello: 2 }, 'ciao-3': { hello: 3 }, piuma: { feather: 5 }, 'piuma-presa': { feather: 17, grab: true }, nido: { nest: true },
};
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
const serve = () => new Promise(ok => { const s = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
  fs.readFile(path.join(ROOT, path.normalize(u)), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(u)] || 'text/plain' }); r.end(d); }); }).listen(0, () => ok(s.address().port)); });

async function record(id) {
  const L = LIST[id], port = await serve(), D = path.join(OUT, '.fr-' + id); fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 412, height: 760 }, deviceScaleFactor: 2, serviceWorkers: 'block' })).newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); await p.route(u => u.hostname !== 'localhost', r => r.abort());
  await p.addInitScript(ls => { localStorage.setItem('magpie:idle', '0');
    for (const k in ls) localStorage.setItem(k, ls[k]);   // LS='{"chiave":"valore"}': per registrare le prove
    const G = ['glass', 'green', 'cobalt', 'shard', 'marble', 'cap', 'coin', 'button', 'key', 'foil', 'pearl', 'ring'];
    localStorage.setItem('magpie:nest', JSON.stringify({ c: Object.fromEntries(G.map((k, i) => [k, 1 + i % 3])), n: 23, last: { k: 'key', at: Date.now() - 9e7 }, seen: Date.now() }));
    localStorage.setItem('magpie:feathers', JSON.stringify({ c: { 0: 3, 1: 1, 4: 2, 6: 1, 9: 1, 12: 2, 15: 1, 16: 1 }, last: { r: 0, at: 1 }, seen: 2 })); }, JSON.parse(process.env.LS || '{}'));
  await p.goto(`http://localhost:${port}/`); await p.waitForTimeout(3200);
  await p.evaluate(() => {   // orologio finto: un fotogramma alla volta; i suoni si annotano e si montano dopo
    document.querySelectorAll('.toast,#toast').forEach(t => t.remove());
    const m = document.querySelector('#hero .money'); if (m) m.textContent = '€1,284.50';
    let VT = performance.now(), a = 9; const Q = [], T0 = VT; window.__snd = [];
    performance.now = () => VT; window.requestAnimationFrame = f => { Q.push(f); return Q.length; }; window.cancelAnimationFrame = () => { Q.length = 0; };
    Math.random = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
    window.__log = k => __snd.push([k, Math.round(VT - window.__t0)]); window.playTreasure = (_, k = 'treasure') => __log(k);
    const par = () => ({ value: 0, setValueAtTime() { }, linearRampToValueAtTime() { }, setTargetAtTime() { } });
    window.AudioContext = function () { return { state: 'running', currentTime: 0, destination: 0, resume() { }, createGain: () => ({ gain: par(), connect: x => x }),
      createOscillator() { const o = { frequency: par(), connect: x => x, stop() { }, start() { const f = o.frequency.value; if (f < 1300) __log('nota-' + Math.round(12 * Math.log2(f / 659.26))); } }; return o; } }; };
    window.__step = () => { VT += 1000 / 30; Q.splice(0).forEach(f => f(VT)); document.querySelectorAll('.lib-dot').forEach(d => { const o = d.style.opacity - .1; o > 0 ? d.style.opacity = o : d.remove(); }); };
    window.__dot = (x, y) => { const d = document.createElement('div'); d.className = 'lib-dot'; d.style.cssText = `position:fixed;left:${x - 24}px;top:${y - 24}px;width:48px;height:48px;border-radius:50%;border:3px solid #fff;background:#fff3;opacity:1;z-index:9999;pointer-events:none`; (document.querySelector('dialog[open]') || document.body).appendChild(d); };
    window.__t0 = VT;
  });
  let i = 0; const shot = async () => { await p.screenshot({ path: `${D}/${String(i++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 90 }); };
  const run = async n => { for (let k = 0; k < n; k++) { await shot(); await p.evaluate(() => __step()); } };
  const center = sel => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
  const tap = async sel => { const [x, y] = await center(sel); await p.evaluate(([x, y]) => __dot(x, y), [x, y]); await p.mouse.click(x, y); };
  if (L.splash) {
    await p.evaluate(async () => { const h = new DOMParser().parseFromString(await (await fetch('index.html')).text(), 'text/html').querySelector('#splash'); h.style.transition = 'none'; document.body.appendChild(h); __snd.push(['treasure', 380]); });
    await p.waitForTimeout(300);
    for (let k = 0; k < 84; k++) { await p.evaluate(t => { const s = document.getElementById('splash'); s.getAnimations({ subtree: true }).forEach(a => { a.pause(); a.currentTime = t; }); s.querySelectorAll('svg').forEach(v => { v.pauseAnimations(); v.setCurrentTime(t / 1000); }); s.style.opacity = Math.max(0, Math.min(1, 1 - (t - 1800) / 400)); }, k * 1000 / FPS); await shot(); }
  } else if (L.nest) {
    await p.evaluate(() => Magpie.openNest()); await p.waitForTimeout(500); await p.evaluate(() => { window.__t0 = performance.now(); __snd.length = 0; });
    await run(12); await tap('.nest-bird'); await run(40);
    for (const k of ['glass', 'green', 'cobalt', 'shard', 'marble', 'cap', 'coin', 'button', 'key', 'foil', 'pearl', 'ring']) { await tap(`canvas[data-k="${k}"]`); await run(8); }
    await run(60);
  } else if (L.feather !== undefined) {
    await p.evaluate(r => Magpie.feather(r), L.feather); if (L.grab) await p.evaluate(() => { for (let k = 0; k < 150; k++) __step(); window.__t0 = performance.now(); });
    if (L.grab) { await run(20); for (let t = 0; t < 4; t++) { await tap('.mpx-feather'); await run(t < 3 ? 40 : 110); } }
    else for (let k = 0; k < 900 && await p.evaluate(() => !!document.querySelector('.mpx-feather,.mpx-star')); k++) await run(1);
  } else {
    await p.evaluate(({ h, n }) => { if (h) { const r = Math.random; Math.random = () => [.1, .5, .9][h - 1]; Magpie.play('hello'); Math.random = r; } else Magpie.play(n); }, { h: L.hello, n: L.arg });
    const alive = () => p.evaluate(() => !!document.querySelector('.mpx-bird'));
    if (L.hello) await p.evaluate(() => { });
    for (let k = 0; k < 800 && await alive(); k++) {
      if (k === L.tap) await p.evaluate(() => { const r = document.querySelector('.mpx-bird').getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * .6; __dot(x, y); document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', clientX: x, clientY: y })); });
      await run(1);
    }
  }
  await run(8); const snd = await p.evaluate(() => __snd); await b.close();
  await p.context().close().catch(() => { });
  const files = snd.map(([k]) => k.startsWith('nota-') ? path.join(OUT, `${k}.mp3`) : path.join(ROOT, `sounds/magpie-${k}.mp3`));
  const mix = snd.length ? snd.map(([, t], j) => `[${j + 1}]aresample=44100,adelay=${t}:all=1[s${j}]`).join(';') + ';' + snd.map((_, j) => `[s${j}]`).join('') + `amix=inputs=${snd.length}:normalize=0:duration=longest,apad[a]` : null;
  const f = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', FPS, '-i', `${D}/%04d.jpg`, ...files.flatMap(x => ['-i', x]), ...(mix ? ['-filter_complex', mix, '-map', '0:v', '-map', '[a]', '-shortest', '-c:a', 'aac', '-b:a', '128k'] : []),
    '-c:v', 'libx264', '-crf', '22', '-pix_fmt', 'yuv420p', '-g', '15', '-movflags', '+faststart', path.join(OUT, id + '.mp4')], { encoding: 'utf8' });
  fs.rmSync(D, { recursive: true, force: true });
  console.log(id, (i / FPS).toFixed(1) + ' s', JSON.stringify(snd), errs.length ? 'ERRORI ' + errs : '', f.stderr || ''); process.exit(errs.length || f.status ? 1 : 0);
}
const ids = process.argv.slice(3);
if (ids.length === 1) record(ids[0]).catch(e => { console.log(ids[0], 'FERMO', e.message); process.exit(1); });
else { const q = ids.length ? ids : Object.keys(LIST); let bad = 0; const next = () => { const id = q.shift(); if (!id) return; spawn(process.execPath, [__filename, OUT, id], { stdio: 'inherit' }).on('exit', c => { bad += !!c; process.exitCode = bad ? 1 : 0; next(); }); }; for (let k = 0; k < 4; k++) next(); }
