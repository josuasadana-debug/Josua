// Builds the SZ entry plate assembly from the same dimensions as the 2D drawing (mm).
// Axis of the plate is Z; the entry face (tube side, counterbores) is at z = 0, the exit face at z = -t.
export const FIBRE = [0x2a7fe0, 0xf28a1a, 0x22b066, 0x9a6634, 0x8e979f, 0xf4f4f0, 0xd8262e, 0x1d1f22, 0xf3d21b, 0x7b4bb3, 0xf09bb8, 0x35c6c8];

export function buildPlate(THREE, p, o = {}) {
  const root = new THREE.Group();
  const parts = { plate: [], eyelet: [], bolt: [], pipe: [], tube: [] };
  const m = o.mat || {};
  const mk = (geo, mat, key) => { const me = new THREE.Mesh(geo, mat); me.castShadow = true; me.receiveShadow = true; parts[key].push(me); root.add(me); return me; };
  const n = Math.max(1, Math.round(p.n)), nb = Math.max(0, Math.round(p.nb));
  const R = p.od / 2, Rp = p.pcd / 2, Rb = p.pcdb / 2, cb = Math.min(p.cb, p.t * 0.9);
  const eyes = Array.from({ length: n }, (_, k) => { const a = Math.PI / 2 + k * 2 * Math.PI / n; return [Rp * Math.cos(a), Rp * Math.sin(a)]; });
  const bolts = Array.from({ length: nb }, (_, k) => { const a = Math.PI / 4 + k * 2 * Math.PI / nb; return [Rb * Math.cos(a), Rb * Math.sin(a)]; });

  // plate = two extruded layers: counterbore layer at the entry face, through-hole layer behind it
  const layer = (eyeR, depth, z0) => {
    const s = new THREE.Shape(); s.absarc(0, 0, R, 0, Math.PI * 2, false);
    const hole = (x, y, r) => { const h = new THREE.Path(); h.absarc(x, y, r, 0, Math.PI * 2, true); s.holes.push(h); };
    hole(0, 0, p.dc / 2); eyes.forEach(([x, y]) => hole(x, y, eyeR)); bolts.forEach(([x, y]) => hole(x, y, p.db / 2));
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 40 });
    g.translate(0, 0, z0); return g;
  };
  mk(layer(p.d2 / 2, cb, -cb), m.plate, 'plate');
  mk(layer(p.d1 / 2, p.t - cb, -p.t), m.plate, 'plate');

  // ceramic eyelet: flange in the counterbore, body in the through hole, rounded lip on the entry side
  const ri = p.di / 2, r1 = p.d1 / 2, r2 = p.d2 / 2, rr = Math.max(0.05, Math.min(p.rr, (r2 - ri) * 0.8, cb * 0.9));
  const pts = [new THREE.Vector2(ri, -p.t), new THREE.Vector2(ri, -rr)];
  for (let k = 1; k <= 8; k++) { const a = Math.PI - k * (Math.PI / 2) / 8; pts.push(new THREE.Vector2(ri + rr + rr * Math.cos(a), -rr + rr * Math.sin(a))); }
  pts.push(new THREE.Vector2(r2, 0), new THREE.Vector2(r2, -cb), new THREE.Vector2(r1, -cb), new THREE.Vector2(r1, -p.t), new THREE.Vector2(ri, -p.t));
  const eg = new THREE.LatheGeometry(pts.reverse(), 48); eg.rotateX(Math.PI / 2);
  eyes.forEach(([x, y]) => { const g = eg.clone(); g.translate(x, y, 0); mk(g, m.eyelet, 'eyelet'); });

  // socket head cap screws on the entry face
  const rh = p.db * 0.78, hh = p.db * 0.7;
  bolts.forEach(([x, y]) => {
    const g = new THREE.CylinderGeometry(rh, rh, hh, 36); g.rotateX(Math.PI / 2); g.translate(x, y, hh / 2); mk(g, m.bolt, 'bolt');
    if (!o.noDetail) { const s = new THREE.CircleGeometry(p.db * 0.38, 6); s.translate(x, y, hh + 0.05); mk(s, m.socket || m.bolt, 'bolt'); }
  });

  if (o.withPipe) {
    // FRP guide pipe sticking out on the entry side, FRP rod inside
    const ro = p.dc / 2 - 0.6, rin = Math.max(1, ro - 2.2), L = p.od * 1.25;
    const pg = new THREE.LatheGeometry([new THREE.Vector2(rin, -p.t - 12), new THREE.Vector2(ro, -p.t - 12), new THREE.Vector2(ro, L), new THREE.Vector2(rin, L), new THREE.Vector2(rin, -p.t - 12)], 48);
    pg.rotateX(Math.PI / 2); mk(pg, m.pipe, 'pipe');
    const fg = new THREE.CylinderGeometry(rin - 0.5, rin - 0.5, L + p.t + 130, 32); fg.rotateX(Math.PI / 2); fg.translate(0, 0, (L + 10 - p.t - 120) / 2); mk(fg, m.frp, 'pipe');
  }
  if (o.withTubes) {
    eyes.forEach(([x, y], i) => {
      const c = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x * 1.8, y * 1.8, 230), new THREE.Vector3(x * 1.2, y * 1.2, 70), new THREE.Vector3(x, y, 10),
        new THREE.Vector3(x, y, 0), new THREE.Vector3(x, y, -p.t), new THREE.Vector3(x * 0.9, y * 0.9, -p.t - 40), new THREE.Vector3(x * 0.62, y * 0.62, -p.t - 120)]);
      const g = new THREE.TubeGeometry(c, 140, p.tube / 2, 14, false);
      mk(g, (m.tube && m.tube[i % m.tube.length]) || m.plate, 'tube');
    });
  }
  root.userData.parts = parts;
  return root;
}
