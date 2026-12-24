// pengu-glb.js — sam_dev0's penguin dev (Tripo model) walking in the hero.
// Loads the rigged GLB, plays its in-place walk on loop, turns his head toward
// the cursor, gives a little hop when clicked. Pauses when off screen.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export function mountPengu(el, url) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
  catch (e) { el.hidden = true; return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.style.cssText = "width:100%;height:100%;display:block";
  el.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(28, 1, 0.05, 50);

  scene.add(new THREE.HemisphereLight(0xfff8ec, 0xc9b99c, 1.8));
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(2, 4, 3); scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfe3ff, 1.2); rim.position.set(-3, 2, -2); scene.add(rim);

  // soft round shadow + a slim sticker-style platform ring, matching the site
  const ground = new THREE.Group(); scene.add(ground);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 48),
    new THREE.MeshBasicMaterial({ color: 0x23201c, transparent: true, opacity: 0.14 }));
  shadow.rotation.x = -Math.PI / 2; ground.add(shadow);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.24, 64),
    new THREE.MeshBasicMaterial({ color: 0x23201c, transparent: true, opacity: 0.55 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.001; ground.add(ring);
  const dashes = new THREE.Group(); ground.add(dashes);
  for (let i = 0; i < 24; i++) {
    const d = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.035), new THREE.MeshBasicMaterial({ color: 0x23201c, transparent: true, opacity: 0.35 }));
    const a = (i / 24) * Math.PI * 2; d.rotation.x = -Math.PI / 2; d.rotation.z = -a;
    d.position.set(Math.cos(a) * 0.95, 0.002, Math.sin(a) * 0.95); dashes.add(d);
  }

  let mixer = null, head = null, headQ0 = null, headAnimated = false, model = null, baseY = 0, height = 1;
  const clock = new THREE.Clock();
  let tx = 0, ty = 0, lx = 0, ly = 0, hopT = -10;

  new GLTFLoader().load(url, (gltf) => {
    model = gltf.scene;
    // normalise size: stand on y=0, about 2 units tall, centred
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const s = 2 / size.y; model.scale.setScalar(s);
    box.setFromObject(model);
    const c = box.getCenter(new THREE.Vector3());
    model.position.x -= c.x; model.position.z -= c.z; model.position.y -= box.min.y;
    baseY = model.position.y; height = 2;
    model.rotation.y = -0.5; // three-quarter, strolling toward the text
    model.traverse((o) => {
      if (o.isMesh) { o.frustumCulled = false; if (o.material) o.material.envMapIntensity = 0.6; }
      if (o.isBone && /head$/i.test(o.name)) head = o;
    });
    scene.add(model);
    if (head) headQ0 = head.quaternion.clone();
    const r = Math.max(size.x, size.z) * s * 0.6; shadow.scale.setScalar(r); ring.scale.setScalar(r * 1.15); dashes.scale.setScalar(r * 1.15);

    if (gltf.animations.length) {
      mixer = new THREE.AnimationMixer(model);
      const act = mixer.clipAction(gltf.animations[0]);
      act.play();
      if (head) headAnimated = gltf.animations[0].tracks.some((tr) => tr.name.startsWith(head.name + "."));
      if (reduce.matches) { act.paused = true; act.time = 0.4; }
    }
    frame(); fit();
  }, undefined, () => { el.hidden = true; });

  function fit() {
    const w = el.clientWidth, h = el.clientHeight;
    renderer.setSize(w, h, false); cam.aspect = w / h;
    cam.position.set(0, height * 0.62, height * 3.1);
    cam.lookAt(0, height * 0.47, 0);
    cam.updateProjectionMatrix();
  }
  new ResizeObserver(fit).observe(el); fit();

  addEventListener("pointermove", (e) => {
    const r = el.getBoundingClientRect();
    tx = THREE.MathUtils.clamp((e.clientX - (r.left + r.width / 2)) / (innerWidth * 0.5), -1, 1);
    ty = THREE.MathUtils.clamp((e.clientY - (r.top + r.height * 0.3)) / (innerHeight * 0.5), -1, 1);
  }, { passive: true });
  el.addEventListener("click", () => { hopT = clock.elapsedTime; });

  let visible = true, running = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(); }).observe(el);

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    if (mixer) mixer.update(reduce.matches ? 0 : dt);
    if (!reduce.matches) dashes.rotation.y -= dt * 0.35; // floor slides by under his feet
    lx += (tx - lx) * 0.07; ly += (ty - ly) * 0.07;
    if (head) { if (!headAnimated && headQ0) head.quaternion.copy(headQ0); head.rotation.y += lx * 0.6 + 0.35; head.rotation.x += ly * 0.25; }
    if (model) {
      const h = t - hopT; const k = h < 0.5 ? Math.sin((h / 0.5) * Math.PI) : 0;
      model.position.y = baseY + k * 0.18;
      shadow.material.opacity = 0.14 * (1 - k * 0.5);
    }
    renderer.render(scene, cam);
  }
  function loop() {
    if (running) return; running = true;
    const step = () => { if (!visible) { running = false; return; } frame(); requestAnimationFrame(step); };
    step();
  }
  loop();
}
