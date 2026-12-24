// hero.js — the penguin strolls in from the left, stops beside his chair, sits at the desk
// and starts typing. The headline types along with him: "I build launch sites." etc.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { buildStudio } from "./studio.js";
import { mountCat } from "./cat.js";

const LINES = ["launch sites.", "trading bots.", "3D web games.", "rug-check tools."];
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

export function startTyping(el) {
  if (reduce) { el.textContent = LINES[0]; return; }
  let li = 0, ci = 0, del = false;
  const tick = () => {
    const word = LINES[li];
    if (!del) {
      ci++; el.textContent = word.slice(0, ci);
      if (ci === word.length) { del = true; return setTimeout(tick, 1700); }
      return setTimeout(tick, 55 + Math.random() * 45);
    }
    ci--; el.textContent = word.slice(0, ci);
    if (ci === 0) { del = false; li = (li + 1) % LINES.length; return setTimeout(tick, 350); }
    setTimeout(tick, 28);
  };
  tick();
}

export function mountHero(stage, glbUrl, onArrive) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
  catch (e) { onArrive(); return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.cssText = "width:100%;height:100%;display:block";
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xe8e4dc, 2.0));
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(3.5, 6, 4.5); scene.add(key);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.bias = -0.0004;
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 20 });
  const fill = new THREE.DirectionalLight(0xdfefff, 0.8); fill.position.set(-4, 2, 2); scene.add(fill);
  const studio = buildStudio(scene, 0xf6f5f1);
  const catUpdate = mountCat(scene, "./3d/cat.glb", { yawOffset: window.__catYaw || 0 });

  const H = 1.35;                         // penguin standing height (world units)
  const rig = new THREE.Group(); scene.add(rig);
  const clock = new THREE.Clock();
  // room spots the HTML dots/bubble follow (world coords match the Blender room)
  // each spot lists places in order of preference; the first one on screen is used
  // (phones are too narrow for the bookshelf, so Work falls back to the notebook on the desk)
  const ANCHORS = {
    work: [new THREE.Vector3(-2.25, 1.0, -1.6), new THREE.Vector3(-0.6, 0.64, 0.02)],
    about: [new THREE.Vector3(-0.95, 1.28, -1.85)],
    hire: [new THREE.Vector3(0.12, 0.8, -0.2)],
  };
  const anchorEls = [...stage.querySelectorAll("[data-anchor]")];
  const tmpV = new THREE.Vector3();
  let model, mixer, walk, type, head, hips, lhand;
  let seatX = 0, seatZ = -0.55, sideX = -0.62, startX = -6, seatLift = 0;
  let phase = "load", t0 = 0, walkDur = 4.66;
  let tx = 0, ty = 0, lx = 0, ly = 0;

  const dbg = location.search.includes("debug");
  const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
  const worldPos = (o) => o.getWorldPosition(new THREE.Vector3());

  new GLTFLoader().load(glbUrl, (gltf) => {
    model = gltf.scene; rig.add(model);
    model.traverse((o) => {
      if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; }
      if (o.isBone) { if (/mixamorig:?Head$/.test(o.name)) head = o; if (/mixamorig:?Hips$/.test(o.name)) hips = o; if (/mixamorig:?LeftHand$/.test(o.name)) lhand = o; }
    });
    mixer = new THREE.AnimationMixer(model);
    const clips = gltf.animations;
    const walkClip = clips.find((c) => /walk/i.test(c.name)) || clips[0];
    const typeClip = clips.find((c) => /typ|laptop|sit/i.test(c.name)) || null;
    walk = mixer.clipAction(walkClip);
    if (typeClip) { type = mixer.clipAction(typeClip); type.setLoop(THREE.LoopPingPong); }

    // size from the standing walk pose
    walk.play(); mixer.update(0.001); model.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(model, true);
    model.scale.multiplyScalar(H / box.getSize(new THREE.Vector3()).y); model.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(model, true);
    const c = box.getCenter(new THREE.Vector3());
    model.position.x -= c.x; model.position.z -= c.z; model.position.y -= box.min.y;
    model.updateMatrixWorld(true);

    // measure the seated pose once, then fit chair + desk around it
    if (type) {
      walk.stop(); type.play(); mixer.update(0.001); rig.rotation.y = 0; rig.position.set(0, 0, 0); model.updateMatrixWorld(true);
      const sb = new THREE.Box3().setFromObject(model, true);
      seatLift = -sb.min.y;                                  // seated feet dip below the floor: lift him
      const hp = worldPos(hips), hd = worldPos(lhand);
      const deskBox = new THREE.Box3().setFromObject(studio.desk);
      const backEdge = deskBox.min.z;                        // desk edge on his side
      seatZ = backEdge - sb.max.z - 0.035;                   // small gap: belly never pushes into the desk
      studio.fitTo({ seatTop: hp.y + seatLift - 0.09, deskTop: hd.y + seatLift - 0.02 });
      studio.lap.scale.setScalar(0.72);                      // penguin-sized laptop
      studio.lap.position.z = backEdge + 0.2;                // keys right under his flippers
      studio.chair.position.set(seatX, 0, seatZ + hp.z - 0.12);
      type.stop(); walk.play();
    } else {
      seatZ = -0.7; studio.chair.position.set(seatX, 0, seatZ);
    }
    studio.usePlate();
    walkDur = walkClip.duration * 2;
    fit();

    if (reduce) { toSeated(); onArrive(); }
    else { phase = "walk"; t0 = clock.getElapsedTime(); rig.rotation.y = Math.PI / 2; rig.position.set(startX, 0, seatZ); }
    loop();
  }, undefined, () => { stage.hidden = true; onArrive(); });

  function toSeated() {
    rig.position.set(seatX, seatLift, seatZ); rig.rotation.y = 0;
    if (type) { walk.stop(); type.play(); } else { walk.paused = true; }
    phase = "type";
  }

  function fit() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false); cam.aspect = w / h;
    const dist = w < 640 ? 8.2 : 5.6;
    cam.position.set(0.5, 2.0, dist); cam.lookAt(0, 0.75, -0.35); cam.updateProjectionMatrix();
    const halfW = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * dist * cam.aspect;
    startX = -halfW - 1.6;
    if (phase === "walk") rig.position.x = Math.min(rig.position.x, sideX);
  }
  new ResizeObserver(fit).observe(stage);

  addEventListener("pointermove", (e) => {
    const r = stage.getBoundingClientRect();
    tx = THREE.MathUtils.clamp((e.clientX - (r.left + r.width / 2)) / (innerWidth * 0.5), -1, 1);
    ty = THREE.MathUtils.clamp((e.clientY - (r.top + r.height * 0.45)) / (innerHeight * 0.6), -1, 1);
  }, { passive: true });

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    if (mixer) mixer.update(dt);
    catUpdate(dt);

    if (phase === "walk") {                         // steady stroll to beside the chair
      const p = Math.min(1, (t - t0) / walkDur);
      rig.position.x = startX + (sideX - startX) * p;
      if (p >= 1) { phase = "sit"; t0 = t; if (type) { type.reset().play(); walk.crossFadeTo(type, 0.6, false); } }
    } else if (phase === "sit") {                   // turn to the desk and slide onto the chair
      const k = ease(Math.min(1, (t - t0) / 0.9));
      rig.rotation.y = Math.PI / 2 * (1 - k);
      rig.position.x = sideX + (seatX - sideX) * k; rig.position.y = seatLift * k;
      if (k >= 1) { phase = "type"; onArrive(); }
    }
    if (phase === "type" && head) {                 // glance up at your cursor now and then
      lx += (tx - lx) * 0.05; ly += (ty - ly) * 0.05;
      head.rotation.y += lx * 0.35; head.rotation.x += ly * 0.12;
    }
    if (dbg) { window.__hero = { rig, studio, cam, phase };
    }
    const sw = stage.clientWidth, sh = stage.clientHeight;
    const narrow = sw < 640;
    for (const el of anchorEls) {
      const k = el.dataset.anchor;
      let px = 0, py = 0;
      const toScreen = () => { tmpV.project(cam); px = (tmpV.x + 1) / 2 * sw; py = (1 - tmpV.y) / 2 * sh; };
      if (k === "head") {
        if (!head) continue;
        head.getWorldPosition(tmpV);
        if (narrow) { tmpV.y += 0.62; } else { tmpV.y += 0.42; tmpV.x += 0.28; }
        toScreen();
      } else {
        for (const a of ANCHORS[k]) { tmpV.copy(a); toScreen(); if (px > 28 && px < sw - 28 && py > 70 && py < sh - 28) break; }
        el.classList.toggle("flip", px > sw * 0.62);   // label goes on the side with room
      }
      el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
    }
    renderer.render(scene, cam);
  }
  let running = false, visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(); }).observe(stage);
  function loop() {
    if (running) return; running = true;
    const step = () => { if (!visible) { running = false; return; } frame(); requestAnimationFrame(step); };
    step();
  }
}
