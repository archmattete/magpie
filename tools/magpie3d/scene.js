import { makeBird, setupScene, THREE } from '/bird.js';
const W = innerWidth, H = innerHeight;
const cv = document.createElement('canvas'); cv.style.cssText = `position:fixed;inset:0;width:${W}px;height:${H}px;z-index:50;pointer-events:none`;
document.body.appendChild(cv);
const { renderer, scene, cam } = setupScene(cv, W, H, devicePixelRatio);
const bird = makeBird(); scene.add(bird); const S = 25;
const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .45, depthWrite: false }));
scene.add(shadow); shadow.position.z = -400;
const fab = document.querySelector('.fab').getBoundingClientRect();
const card = [...document.querySelectorAll('section,div')].find(e => /COLLECTION VALUE/i.test(e.innerText) && e.getBoundingClientRect().height < 200 && e.getBoundingClientRect().height > 80).getBoundingClientRect();
const F = { x: fab.x + fab.width/2, y: fab.y + fab.height/2 + 8 }, G = H - 14, C = card.top + 1;
const LEFT = -2.6, RIGHT = -0.55, FRONT = -1.57;
// segmenti: salti/voli [t0, t1, x0, y0, x1, y1, altezza, volo?]
const J = [
  [0.15, 0.75, F.x, F.y, F.x - 70, G, 46, 0],
  [0.95, 1.35, F.x - 70, G, F.x - 135, G, 26, 0],
  [1.55, 1.95, F.x - 135, G, F.x - 200, G, 26, 0],
  [2.15, 2.55, F.x - 200, G, F.x - 258, G, 26, 0],
  [3.55, 4.6, F.x - 258, G, card.left + 150, C, 70, 1],
  [5.65, 6.05, card.left + 150, C, card.left + 225, C, 22, 0],
  [6.3, 7.25, card.left + 225, C, F.x, F.y, 40, 1],
];
const T = 7.6;
const ease = u => u < .5 ? 2*u*u : 1 - (-2*u + 2)**2/2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const bump = (t, c, w) => Math.max(0, 1 - Math.abs(t - c) / w);   // triangolino
const smooth = (t, a, b) => { const u = clamp((t - a) / (b - a)); return u*u*(3 - 2*u); };
function headingAt(t) {
  let h = LEFT;
  h += (FRONT - LEFT) * smooth(t, 2.6, 2.95);
  h += (RIGHT - FRONT) * smooth(t, 3.15, 3.5);
  h += (FRONT - RIGHT) * smooth(t, 4.6, 4.85) * .55;
  h += (RIGHT - (FRONT + (RIGHT-FRONT)*.45)) * smooth(t, 5.4, 5.6) * 1;
  return h;
}
window.renderAt = (t) => {
  t = ((t % T) + T) % T;
  let x = J[0][2], y = J[0][3], air = 0, fly = 0, land = 99, take = 99;
  for (let i = 0; i < J.length; i++) {
    const [t0, t1, x0, y0, x1, y1, h, f] = J[i];
    if (t >= t1) { x = x1; y = y1; land = Math.min(land, t - t1); }
    else if (t >= t0) { const u = (t - t0) / (t1 - t0), e = f ? ease(u) : u; x = x0 + (x1 - x0) * e; y = y0 + (y1 - y0) * e - h * 4 * u * (1 - u); air = 1; fly = f; land = 99; break; }
    else { take = Math.min(take, t0 - t); break; }
  }
  if (t < J[0][0]) { x = J[0][2]; y = J[0][3]; }
  // comparsa dal + e rientro
  const appear = smooth(t, 0, .35) * (1 - smooth(t, 6.95, 7.25));
  const over = 1 + .12 * bump(t, .35, .15);
  bird.scale.setScalar(S * appear * over);
  bird.position.set(x, -y, 0);
  bird.rotation.set(.28, headingAt(t), 0);
  const { rig, neck, wings, tail, eyes } = bird.userData;
  // schiacciamento: preparazione al salto, allungamento in aria, atterraggio
  const pre = take < .12 ? 1 - take / .12 : 0, post = land < .16 ? 1 - land / .16 : 0;
  const sq = 1 - .16 * pre - .13 * post + (air && !fly ? .06 : 0);
  rig.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
  // becchettate sulla scheda + guardarsi intorno (piccoli angoli, dal collo)
  const peck = bump(t, 4.95, .14) + bump(t, 5.25, .14);
  rig.rotation.z = -.55 * peck + (fly ? .12 : 0);
  neck.rotation.z = -.35 * peck + .18 * Math.sin(Math.PI * smooth(t, 2.95, 3.15)) ;
  neck.rotation.y = .32 * Math.sin(2 * Math.PI * smooth(t, 2.7, 3.3)) * (t < 3.4 ? 1 : 0);
  // coda: si alza in aria, oscilla all'atterraggio, scatto dopo le becchettate
  tail.rotation.z = (air ? -.22 : 0) + (land < .7 ? -.3 * Math.exp(-land * 6) * Math.cos(land * 22) : 0) - .25 * (bump(t, 5.08, .12) + bump(t, 5.38, .12)) + .03 * Math.sin(t * 3);
  // ali: battito in volo, leggero sbuffo nei saltelli
  const flap = fly ? .35 + .85 * (.5 + .5 * Math.sin(t * 2 * Math.PI * 7)) : (air ? .18 : 0);
  wings.forEach(w => { w.rotation.x = flap * w.userData.s * 1.1; w.rotation.z = fly ? -.25 : 0; });
  const blink = bump(t, 1.25, .05) + bump(t, 3.05, .05) + bump(t, 6.2, .05);
  eyes.forEach(e => e.scale.y = 1 - .85 * clamp(blink));
  // ombra sul "pavimento" sotto la gazza
  let gy = y; for (const [t0, t1, x0, y0, x1, y1] of J) if (t >= t0 && t < t1) gy = y0 + (y1 - y0) * ((t - t0) / (t1 - t0));
  const hgt = Math.max(0, gy - y);
  shadow.position.set(x - 6, -gy - 2, -400);
  const ss = S * 1.6 * appear * (1 - Math.min(.5, hgt / 300));
  shadow.scale.set(ss, ss * .22, 1); shadow.material.opacity = .45 * (1 - Math.min(.8, hgt / 200));
  renderer.render(scene, cam);
};
window.SCENE_T = T; window.renderAt(1); window.sceneReady = true;
