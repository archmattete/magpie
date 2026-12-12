'use strict';

/* ===================== ▦ Lettore di codici a barre (fotocamera) =====================
   Legge EAN-13 / ISBN, EAN-8, UPC e Code 128 dal vivo.
   Usa il lettore integrato del browser (BarcodeDetector: Chrome su Android) e, se manca,
   la libreria ZXing (vendor/zxing), caricata solo quando serve.
   Barcode.scan() → Promise con il codice letto, oppure null se annulli. */

const Barcode = (() => {
  let zxP = null;
  const loadZX = () => zxP || (zxP = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'vendor/zxing/zxing.min.js';
    s.onload = () => res(window.ZXing);
    s.onerror = () => { zxP = null; rej(new Error('The barcode reader could not be loaded (offline?)')); };
    document.head.appendChild(s);
  }));
  const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf'];

  // Cifra di controllo EAN/UPC: scarta le letture sbagliate
  function validEAN(code) {
    if (!/^\d{8}$|^\d{12,13}$/.test(code)) return false;
    const d = code.split('').map(Number), check = d.pop();
    const sum = d.reverse().reduce((s, n, i) => s + n * (i % 2 ? 1 : 3), 0);
    return (10 - sum % 10) % 10 === check;
  }

  async function makeDetector() {
    if ('BarcodeDetector' in window) {
      try {
        const sup = await BarcodeDetector.getSupportedFormats();
        const f = FORMATS.filter(x => sup.includes(x));
        if (f.length) { const d = new BarcodeDetector({ formats: f }); return v => d.detect(v).then(r => r[0]?.rawValue || null).catch(() => null); }
      } catch { /* si passa a ZXing */ }
    }
    const ZX = await loadZX();
    const hints = new Map();
    hints.set(ZX.DecodeHintType.POSSIBLE_FORMATS, ['EAN_13', 'EAN_8', 'UPC_A', 'UPC_E', 'CODE_128', 'CODE_39', 'ITF'].map(k => ZX.BarcodeFormat[k]));
    hints.set(ZX.DecodeHintType.TRY_HARDER, true);
    const reader = new ZX.MultiFormatReader();
    reader.setHints(hints);
    const c = document.createElement('canvas'), ctx = c.getContext('2d', { willReadFrequently: true });
    return async v => {
      const w = v.videoWidth, h = v.videoHeight;
      if (!w) return null;
      // solo la fascia centrale, dove c'è il riquadro: più veloce e più preciso
      const bh = Math.round(h * 0.5);
      c.width = w; c.height = bh;
      ctx.drawImage(v, 0, Math.round(h * 0.25), w, bh, 0, 0, w, bh);
      try { return reader.decode(new ZX.BinaryBitmap(new ZX.HybridBinarizer(new ZX.HTMLCanvasElementLuminanceSource(c)))).getText(); }
      catch { return null; }
    };
  }

  // codice a barre da una foto salvata: lettore del browser, poi ZXing sull'immagine intera (anche ruotata)
  async function decodeFile(file) {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    if ('BarcodeDetector' in window) {
      try { const r = await new BarcodeDetector({ formats: FORMATS }).detect(bmp); if (r[0]?.rawValue) return r[0].rawValue; } catch { /* si passa a ZXing */ }
    }
    const ZX = await loadZX();
    const hints = new Map();
    hints.set(ZX.DecodeHintType.POSSIBLE_FORMATS, ['EAN_13', 'EAN_8', 'UPC_A', 'UPC_E', 'CODE_128', 'CODE_39', 'ITF'].map(k => ZX.BarcodeFormat[k]));
    hints.set(ZX.DecodeHintType.TRY_HARDER, true);
    const reader = new ZX.MultiFormatReader();
    reader.setHints(hints);
    for (const max of [1400, 2400, 900]) {
      for (const rot of [0, 90]) {
        const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
        const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
        const c = document.createElement('canvas');
        c.width = rot ? h : w; c.height = rot ? w : h;
        const x = c.getContext('2d');
        if (rot) { x.translate(h, 0); x.rotate(Math.PI / 2); }
        x.drawImage(bmp, 0, 0, w, h);
        try { return reader.decode(new ZX.BinaryBitmap(new ZX.HybridBinarizer(new ZX.HTMLCanvasElementLuminanceSource(c)))).getText(); } catch { /* prova la prossima */ }
      }
    }
    return null;
  }

  function dialog() {
    let d = $('#dlg-bc');
    if (d) return d;
    document.body.insertAdjacentHTML('beforeend', `<dialog id="dlg-bc" class="bc-dlg">
      <div class="bc-wrap"><video id="bc-video" playsinline muted autoplay></video><div class="bc-frame"><i></i></div></div>
      <div class="bc-bar"><p id="bc-msg">Point the camera at the barcode (ISBN, EAN, UPC)</p>
        <div class="bc-acts"><label class="btn" id="bc-gal">🖼️ From gallery<input type="file" accept="image/*" hidden></label><button type="button" class="btn" id="bc-torch" hidden>🔦 Light</button><button type="button" class="btn" id="bc-cancel">Cancel</button></div></div>
    </dialog>`);
    return $('#dlg-bc');
  }

  function scan() {
    return new Promise(async resolve => {
      const d = dialog(), video = $('#bc-video'), msg = $('#bc-msg');
      let stream = null, timer = null, done = false, lastCode = '', torch = false;
      const finish = code => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        stream?.getTracks().forEach(t => t.stop());
        video.srcObject = null;
        if (d.open) d.close();
        resolve(code);
      };
      $('#bc-cancel').onclick = () => finish(null);
      const inp = $('#bc-gal input');
      inp.value = '';
      inp.onchange = async () => {
        const f = inp.files[0];
        if (!f) return;
        msg.textContent = 'Reading the barcode in the photo…';
        const code = await decodeFile(f).catch(() => null);
        if (code) { navigator.vibrate?.(60); finish(String(code).trim()); }
        else msg.textContent = '⚠️ No barcode found in that photo: try a closer, sharper one, or use the camera';
      };
      d.oncancel = e => { e.preventDefault(); finish(null); };
      d.showModal();
      msg.textContent = 'Point the camera at the barcode (ISBN, EAN, UPC)';
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      } catch (e) {
        toast(e.name === 'NotAllowedError' ? 'Camera not allowed: enable it for this site in the browser settings' : 'No camera available');
        finish(null); return;
      }
      if (done) { stream.getTracks().forEach(t => t.stop()); return; }
      video.srcObject = stream;
      await video.play().catch(() => {});
      const track = stream.getVideoTracks()[0];
      if (track?.getCapabilities?.().torch) {
        $('#bc-torch').hidden = false;
        $('#bc-torch').onclick = () => { torch = !torch; track.applyConstraints({ advanced: [{ torch }] }).catch(() => {}); };
      } else $('#bc-torch').hidden = true;
      let detect;
      try { detect = await makeDetector(); } catch (e) { toast(e.message); finish(null); return; }
      const tick = async () => {
        if (done) return;
        const code = String(await detect(video) || '').trim();
        if (code) {
          // EAN/UPC con cifra di controllo giusta: subito; altri formati: due letture uguali di fila
          if (validEAN(code) || code === lastCode) { navigator.vibrate?.(60); finish(code); return; }
          lastCode = code;
        }
        timer = setTimeout(tick, 120);
      };
      tick();
    });
  }

  return { scan, validEAN };
})();
