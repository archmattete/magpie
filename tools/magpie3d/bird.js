import * as THREE from '/three.module.min.js';
// Gazza low poly 3D originale, costruita con forme semplici a facce piatte. Origine = piedi, la gazza guarda verso +x.
const PAL_WING = ['#2c6a92','#3a9cc8','#22567c','#2a86a8','#33608f','#5a3f7e','#2f4d7a'];
const PAL_TAIL = ['#3f7a5a','#2a5240','#4f9a60','#6a4a92','#8a5aa6','#3a9cc8','#2c6a92'];
function facetColors(geo, pick) {               // un colore per faccia (geometria non indicizzata)
  geo = geo.index ? geo.toNonIndexed() : geo;
  const pos = geo.attributes.position, col = [], c = new THREE.Color(), v = new THREE.Vector3();
  for (let f = 0; f < pos.count / 3; f++) {
    v.set(0,0,0); for (let k = 0; k < 3; k++) v.add(new THREE.Vector3().fromBufferAttribute(pos, f*3+k)); v.divideScalar(3);
    c.set(pick(v, f)); for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals(); return geo;
}
const mat = (o) => new THREE.MeshStandardMaterial(Object.assign({ flatShading: true, roughness: .55, metalness: .05 }, o));
export function makeBird() {
  const bird = new THREE.Group();            // tutto
  const rig = new THREE.Group(); bird.add(rig); // si schiaccia/allunga nei salti
  const black = mat({ color: '#23232c' }), white = mat({ color: '#eef0f5', roughness: .7 });
  const irid = mat({ vertexColors: true, metalness: .35, roughness: .35 });
  // corpo: nero sopra, bianco sotto (colore per faccia)
  const body = new THREE.Mesh(facetColors(new THREE.IcosahedronGeometry(1, 1), (v) => (v.y < -.15 && v.x > -.6) || (v.z*v.z > .45 && v.y < .25 && v.x > -.35 && v.x < .55) ? '#eef0f5' : (v.y > .5 ? '#2c2c38' : '#1e1e26')), mat({ vertexColors: true }));
  body.scale.set(1.45, .85, .78); body.rotation.z = .3; body.position.set(0, 1.55, 0); rig.add(body);
  // collo/testa (perno al collo, rotazioni piccole)
  const neck = new THREE.Group(); neck.position.set(.95, 2.3, 0); rig.add(neck);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(.55, 1), mat({ color: '#272732' })); head.scale.set(1.12, .95, .9); head.position.set(.25, .35, 0); neck.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(.16, .62, 4), mat({ color: '#121216', roughness: .3 })); beak.rotation.z = -Math.PI/2; beak.position.set(.98, .28, 0); neck.add(beak);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.IcosahedronGeometry(.11, 0), mat({ color: '#050506', roughness: .1, metalness: .2 })); e.position.set(.62, .48, .42*s); neck.add(e); (bird.userData.eyes ||= []).push(e);
    const g = new THREE.Mesh(new THREE.IcosahedronGeometry(.035, 0), new THREE.MeshBasicMaterial({ color: '#ffffff' })); g.position.set(.69, .52, .47*s); neck.add(g); }
  // ali iridescenti (perno alla spalla)
  const wings = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(.45, 1.95, .6*s); pivot.rotation.y = -.12*s; rig.add(pivot);
    const shape = new THREE.Shape(); shape.moveTo(.2,0); shape.lineTo(-2.3,-.75); shape.lineTo(-1.7,-.2); shape.lineTo(-1.0,.22); shape.lineTo(.3,.35); shape.lineTo(.2,0);
    const g = facetColors(new THREE.ExtrudeGeometry(shape, { depth: .12, bevelEnabled: false }), (v, f) => v.x > -.6 && v.y > .05 ? '#eef0f5' : PAL_WING[(f*5) % PAL_WING.length]);
    const w = new THREE.Mesh(g, irid); w.position.z = s < 0 ? -.12 : 0; pivot.add(w); pivot.userData.s = s; wings.push(pivot);
  }
  // coda lunga (perno alla base)
  const tail = new THREE.Group(); tail.position.set(-1.15, 1.4, 0); rig.add(tail);
  const ts = new THREE.Shape(); ts.moveTo(0,.2); ts.lineTo(-2.5,.06); ts.lineTo(-2.85,-.2); ts.lineTo(-2.4,-.42); ts.lineTo(0,-.2);
  const tg = facetColors(new THREE.ExtrudeGeometry(ts, { depth: .22, bevelEnabled: true, bevelThickness: .06, bevelSize: .06, bevelSegments: 1, steps: 1 }), (v, f) => PAL_TAIL[Math.min(PAL_TAIL.length-1, Math.floor(-v.x/2.9*PAL_TAIL.length + (f%2)*.6))]);
  const tm = new THREE.Mesh(tg, irid); tm.position.z = -.11; tm.rotation.z = .32; tail.add(tm);
  // zampe
  const leg = mat({ color: '#2a2a33' });
  for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .95, 4), leg); l.position.set(.1, .48, .25*s); rig.add(l);
    const f = new THREE.Mesh(new THREE.BoxGeometry(.5, .06, .1), leg); f.position.set(.25, .03, .25*s); rig.add(f); }
  Object.assign(bird.userData, { rig, neck, wings, tail, tm });
  return bird;
}
export function setupScene(canvas, W, H, dpr) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(0, W, 0, -H, -2000, 2000); cam.position.z = 500;
  scene.add(new THREE.HemisphereLight('#cfe8ff', '#2a2036', 1.6));
  const sun = new THREE.DirectionalLight('#ffffff', 2.4); sun.position.set(-300, 500, 600); scene.add(sun);
  const rim = new THREE.DirectionalLight('#9ad7ff', 1.4); rim.position.set(400, 200, -300); scene.add(rim);
  return { THREE, renderer, scene, cam };
}
export { THREE };
