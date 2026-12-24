// studio.js — the minimal desk studio the penguin walks into.
// Everything is simple geometry with soft materials, so it stays light and on-brand.
import * as THREE from "three";

const WHITE = 0xf4f2ee, OFF = 0xe9e6df, INK = 0x1b1b1a, TEAL = 0x1fa8a6, WOOD = 0xc8a27a;

function mat(color, rough = 0.85, metal = 0) { return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }); }
function box(w, h, d, m) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = o.receiveShadow = true; return o; }
function cyl(rt, rb, h, m, seg = 32) { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.castShadow = o.receiveShadow = true; return o; }

// rounded-edge slab (desk top / laptop parts)
function slab(w, h, d, r, m) {
  const s = new THREE.Shape(); const x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: Math.min(0.012, h / 3), bevelSize: 0.012, bevelSegments: 3 });
  g.rotateX(-Math.PI / 2); g.translate(0, 0, 0);
  const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o;
}

// little sticker texture for the laptop lid
function stickerTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
  g.fillStyle = "#2a2a29"; g.fillRect(0, 0, 256, 256);
  g.fillStyle = "#1fa8a6"; g.beginPath(); g.arc(128, 128, 46, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#f6f5f1"; g.font = "600 34px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("S0", 128, 130);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// sweep profile: flat floor, quarter curve, then the back wall
const CYC = { floorZ: -1.4, r: 1.1, top: 7, front: 6, width: 40, wallZ: -2.5 };
function cyclorama() {
  const pts = [];
  pts.push([0, CYC.front]);
  for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI / 2; pts.push([CYC.r - Math.cos(a) * CYC.r, CYC.floorZ - Math.sin(a) * CYC.r]); }
  pts.push([CYC.top, CYC.wallZ]);
  const g = new THREE.PlaneGeometry(CYC.width, 1, 1, pts.length - 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const row = Math.round((0.5 - p.getY(i)) * (pts.length - 1)); const [y, z] = pts[row];
    p.setXYZ(i, p.getX(i), y, z);
  }
  g.computeVertexNormals();
  // normals must face the camera (+z / +y side)
  const n = g.attributes.normal; if (n.getY(0) < 0 || n.getZ(n.count - 1) < 0) { g.scale(1, 1, 1); for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xfbf8f2, emissive: 0xefeae1, emissiveIntensity: 0.5, roughness: 0.95, side: THREE.DoubleSide }));
  m.receiveShadow = true; return m;
}

// glowing teal neon text, drawn on a canvas
function neonSign(text) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 256; const g = c.getContext("2d");
  g.font = "500 150px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.strokeStyle = "#2fd6d2"; g.lineWidth = 9; g.lineJoin = "round";
  for (const [blur, alpha] of [[60, 0.5], [30, 0.7], [12, 0.9]]) { g.shadowColor = `rgba(47,214,210,${alpha})`; g.shadowBlur = blur; g.strokeText(text, 512, 132); }
  g.shadowBlur = 4; g.shadowColor = "#bff7f5"; g.strokeStyle = "#e9fffe"; g.lineWidth = 3.5; g.strokeText(text, 512, 132);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.375), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false }));
  return m;
}

const WALL_Z = -1.9;
function office(root) {
  const lit = (c, r = 0.9, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, emissive: c, emissiveIntensity: e });
  // floor (light oak) and wall (warm off-white)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 12), lit(0xe7dcc9, 0.8, 0.12));
  floor.rotation.x = -Math.PI / 2; floor.position.z = WALL_Z + 6; floor.receiveShadow = true; root.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 8), lit(0xf4f1ea, 0.95, 0.35));
  wall.position.set(0, 4, WALL_Z); wall.receiveShadow = true; root.add(wall);
  const skirting = box(40, 0.09, 0.03, lit(0xe9e4da, 0.8)); skirting.position.set(0, 0.045, WALL_Z + 0.015); root.add(skirting);

  // window with daylight
  const win = new THREE.Group(); win.position.set(1.65, 1.3, WALL_Z + 0.01); root.add(win);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.1), new THREE.MeshBasicMaterial({ color: 0xdcecf3, toneMapped: false }));
  glass.position.z = 0.005; win.add(glass);
  const frameM = lit(0xffffff, 0.6, 0.2);
  [[0, 0.57, 1.32, 0.06], [0, -0.57, 1.32, 0.06], [-0.63, 0, 0.06, 1.2], [0.63, 0, 0.06, 1.2], [0, 0, 0.035, 1.1], [0, 0.05, 1.2, 0.035]]
    .forEach(([x, y, w, h]) => { const f = box(w, h, 0.05, frameM); f.position.set(x, y, 0.03); win.add(f); });
  const sill = box(1.42, 0.04, 0.16, frameM); sill.position.set(0, -0.62, 0.08); win.add(sill);
  const sun = new THREE.PointLight(0xfff4e0, 1.2, 4, 1.5); sun.position.set(1.65, 1.4, WALL_Z + 0.8); root.add(sun);

  // bookshelf on the left (he walks past it)
  const shelf = new THREE.Group(); shelf.position.set(-2.15, 0, WALL_Z + 0.2); root.add(shelf);
  const woodM = lit(0xd9c3a2, 0.75, 0.08);
  const sideL = box(0.04, 1.7, 0.34, woodM); sideL.position.set(-0.48, 0.85, 0); shelf.add(sideL);
  const sideR = sideL.clone(); sideR.position.x = 0.48; shelf.add(sideR);
  const backP = box(1.0, 1.7, 0.02, lit(0xe8dcc6, 0.9, 0.1)); backP.position.set(0, 0.85, -0.16); shelf.add(backP);
  const BOOKS = [0x1fa8a6, 0x2b2b2a, 0xd8cbb3, 0xc9765a, 0x9db39a, 0xf0ebe2, 0x5d6b78];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  [0.02, 0.44, 0.86, 1.28, 1.68].forEach((y, row) => {
    const b = box(0.96, 0.03, 0.34, woodM); b.position.set(0, y, 0); shelf.add(b);
    if (row === 4) return;
    let x = -0.44; const end = row === 2 ? 0.05 : 0.42;
    while (x < end) {
      const w = 0.035 + rnd() * 0.035, h = 0.24 + rnd() * 0.12;
      const bk = box(w, h, 0.22, lit(BOOKS[Math.floor(rnd() * BOOKS.length)], 0.8, 0.05));
      bk.position.set(x + w / 2, y + 0.015 + h / 2, 0.02); shelf.add(bk); x += w + 0.006;
    }
    if (row === 2) { const pot = cyl(0.07, 0.055, 0.12, lit(0xf0ebe2)); pot.position.set(0.25, y + 0.075, 0.02); shelf.add(pot);
      const bush = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), lit(0x7fa37a)); bush.position.set(0.25, y + 0.2, 0.02); bush.castShadow = true; shelf.add(bush); }
  });

  // floor lamp on the right
  const lamp = new THREE.Group(); lamp.position.set(1.95, 0, -1.25); root.add(lamp);
  const ink = lit(0x1b1b1a, 0.5);
  const lb = cyl(0.16, 0.18, 0.03, ink); lb.position.y = 0.015; lamp.add(lb);
  const pole = cyl(0.014, 0.014, 1.45, ink, 10); pole.position.y = 0.74; lamp.add(pole);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.22, 0.26, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0xf6efe2, emissive: 0xffe6bd, emissiveIntensity: 0.6, side: THREE.DoubleSide, roughness: 0.9 }));
  shade.position.y = 1.55; shade.castShadow = true; lamp.add(shade);
  const warm = new THREE.PointLight(0xffd9a0, 1.0, 3, 1.6); warm.position.y = 1.45; lamp.add(warm);

  // tall plant, far right
  const tp = new THREE.Group(); tp.position.set(2.65, 0, -1.4); root.add(tp);
  const bigPot = cyl(0.2, 0.15, 0.4, lit(0xe9e4da)); bigPot.position.y = 0.2; tp.add(bigPot);
  for (let i = 0; i < 9; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), lit(i % 2 ? 0x7fa37a : 0x6b9468));
    leaf.scale.set(0.45, 1.25, 0.18); const a = i * 0.7;
    leaf.position.set(Math.cos(a) * 0.17, 0.62 + (i % 3) * 0.2, Math.sin(a) * 0.12); leaf.rotation.z = Math.cos(a) * 0.5; leaf.castShadow = true; tp.add(leaf);
  }

  // soft rug under the desk
  const rs = new THREE.Shape(); const W = 2.0, D = 1.5, R = 0.25, x0 = -W / 2, y0 = -D / 2;
  rs.moveTo(x0 + R, y0); rs.lineTo(x0 + W - R, y0); rs.quadraticCurveTo(x0 + W, y0, x0 + W, y0 + R); rs.lineTo(x0 + W, y0 + D - R);
  rs.quadraticCurveTo(x0 + W, y0 + D, x0 + W - R, y0 + D); rs.lineTo(x0 + R, y0 + D); rs.quadraticCurveTo(x0, y0 + D, x0, y0 + D - R); rs.lineTo(x0, y0 + R); rs.quadraticCurveTo(x0, y0, x0 + R, y0);
  const rug = new THREE.Mesh(new THREE.ShapeGeometry(rs), lit(0xcfd8d3, 0.95, 0.08)); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.004, -0.35); rug.receiveShadow = true; root.add(rug);
}

export function buildStudio(scene, bg) {
  const root = new THREE.Group(); scene.add(root);

  // the office: wood floor, back wall, window, bookshelf, lamp, plant, rug
  const officeG = new THREE.Group(); root.add(officeG); office(officeG);
  const sign = neonSign("sam_dev0"); sign.position.set(-0.15, 1.66, WALL_Z + 0.02); officeG.add(sign);
  const neonLight = new THREE.PointLight(0x2fd6d2, 1.4, 2.4, 1.6); neonLight.position.set(-0.15, 1.6, WALL_Z + 0.45); officeG.add(neonLight);

  // desk (at the centre, its front facing the camera)
  const desk = new THREE.Group(); root.add(desk);
  const top = slab(2.4, 0.06, 1.0, 0.06, mat(WHITE, 0.6)); top.position.y = 0.70; desk.add(top);
  const legM = mat(INK, 0.4, 0.3);
  const legs = [];
  [[-1.08, -0.38], [1.08, -0.38], [-1.08, 0.42], [1.08, 0.42]].forEach(([x, z]) => { const l = cyl(0.022, 0.022, 0.70, legM, 12); l.position.set(x, 0.35, z); desk.add(l); legs.push(l); });

  // laptop: keyboard toward the penguin (behind the desk), screen facing him, lid + sticker facing us
  const lap = new THREE.Group(); lap.position.set(0, 0.73, 0.02); desk.add(lap);
  const alu = mat(0xb9bcc0, 0.35, 0.6);
  const base = slab(0.62, 0.022, 0.42, 0.03, alu); lap.add(base);
  const keys = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.2), new THREE.MeshStandardMaterial({ color: 0x2b2c2e, roughness: 0.7 }));
  keys.rotation.x = -Math.PI / 2; keys.position.set(0, 0.0235, -0.05); lap.add(keys);
  const lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.022, 0.2); lidPivot.rotation.x = 0.22; lap.add(lidPivot);
  const lid = slab(0.62, 0.016, 0.42, 0.03, alu); lid.rotation.x = Math.PI / 2; lid.position.set(0, 0.21, 0); lidPivot.add(lid);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.36), new THREE.MeshBasicMaterial({ color: 0x0f2b2b }));
  screen.rotation.y = Math.PI; screen.position.set(0, 0.21, -0.012); lidPivot.add(screen);
  const sticker = new THREE.Mesh(new THREE.CircleGeometry(0.07, 40), new THREE.MeshBasicMaterial({ map: stickerTexture() }));
  sticker.position.set(0, 0.21, 0.018); lidPivot.add(sticker);
  const glow = new THREE.PointLight(0x9fe6e3, 0.9, 1.4); glow.position.set(0, 0.22, -0.15); lap.add(glow);

  // mug + plant
  const mug = cyl(0.06, 0.055, 0.12, mat(TEAL, 0.5)); mug.position.set(0.75, 0.82, 0.12); desk.add(mug);
  const pot = cyl(0.12, 0.09, 0.2, mat(OFF, 0.9)); pot.position.set(-0.9, 0.86, -0.1); desk.add(pot);
  const leafM = mat(0x5d8c5a, 0.8);
  for (let i = 0; i < 7; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), leafM); leaf.castShadow = true;
    const a = (i / 7) * Math.PI * 2; leaf.scale.set(0.45, 1.25, 0.3);
    leaf.position.set(-0.9 + Math.cos(a) * 0.07, 1.10 + (i % 2) * 0.06, -0.1 + Math.sin(a) * 0.07);
    leaf.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a) * 0.5); leaf.userData.leaf = true; desk.add(leaf);
  }

  // chair behind the desk
  const chair = new THREE.Group(); chair.position.set(0, 0, -0.85); root.add(chair);
  const seat = slab(0.62, 0.07, 0.58, 0.08, mat(WOOD, 0.7)); seat.position.y = 0.38; chair.add(seat);
  const back = slab(0.62, 0.05, 0.42, 0.06, mat(WOOD, 0.7)); back.rotation.x = Math.PI / 2 - 0.12; back.position.set(0, 0.70, -0.3); chair.add(back);
  const stem = cyl(0.03, 0.03, 0.36, legM, 12); stem.position.y = 0.19; chair.add(stem);
  const foot = cyl(0.24, 0.24, 0.02, mat(0x8a8780, 0.5, 0.2), 32); foot.position.y = 0.012; chair.add(foot);

  // fit the furniture to the penguin's real seated pose (measured at load)
  function fitTo({ seatTop, deskTop }) {
    const dy = seatTop - 0.455; seat.position.y += dy; back.position.y += dy;
    stem.scale.y = (0.36 + dy) / 0.36; stem.position.y = (0.36 + dy) / 2;
    const dd = deskTop - 0.73; [top, lap, mug, pot].forEach((o) => (o.position.y += dd));
    desk.children.forEach((o) => { if (o.userData.leaf) o.position.y += dd; });
    legs.forEach((l) => { l.scale.y = (0.70 + dd) / 0.70; l.position.y = (0.70 + dd) / 2; });
  }
  // Blender-rendered room behind the canvas: hide our stand-in room, turn the desk + laptop into
  // invisible cut-outs (depth only) so the penguin still disappears behind them, and catch his shadow.
  // hide every stand-in piece straight away, so only the Blender room ever shows
  officeG.visible = false; chair.visible = false; mug.visible = false; pot.visible = false;
  desk.children.forEach((o) => { if (o.userData.leaf) o.visible = false; });
  const hole = new THREE.MeshBasicMaterial({ colorWrite: false });
  [top, ...legs, lap].forEach((g) => g.traverse((o) => {
    if (o.isMesh) { o.material = hole; o.renderOrder = -10; o.castShadow = false; o.receiveShadow = false; }
    if (o.isLight) o.visible = false;
  }));
  function usePlate() {
    const shadowM = new THREE.ShadowMaterial({ opacity: 0.16 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), shadowM); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.001; floor.receiveShadow = true; root.add(floor);
    const tb = new THREE.Box3().setFromObject(top);
    const deskShadow = new THREE.Mesh(new THREE.PlaneGeometry(tb.max.x - tb.min.x, tb.max.z - tb.min.z), shadowM);
    deskShadow.rotation.x = -Math.PI / 2; deskShadow.position.set(0, tb.max.y + 0.002, (tb.min.z + tb.max.z) / 2); deskShadow.receiveShadow = true; root.add(deskShadow);
  }
  return { root, desk, chair, lap, fitTo, usePlate };
}
