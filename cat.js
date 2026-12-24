// cat.js — Sam's orange tabby wanders across the floor in front of the desk.
// Model: "Stripe the Cat" by DreamNoms (CC-BY), recoloured.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const FPS = 24;              // the source animation runs at 24 fps
const WALK = [78, 108];      // one clean step cycle
const IDLE = [150, 210];     // standing, tail swish
const HEIGHT = 0.3;          // world units (penguin is 1.35)
const SPEED = 0.26;          // metres per second
const PATH = { z: 0.72, x0: -1.9, x1: 1.9 };

export function mountCat(scene, url, { yawOffset = 0 } = {}) {
  const rig = new THREE.Group(); scene.add(rig);
  let mixer, walk, idle, ready = false;
  let dir = 1, state = "walk", wait = 0;
  rig.position.set(PATH.x0 + 0.8, 0, PATH.z);

  new GLTFLoader().load(url, (g) => {
    const m = g.scene; rig.add(m);
    m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    mixer = new THREE.AnimationMixer(m);
    const all = g.animations[0];
    walk = mixer.clipAction(THREE.AnimationUtils.subclip(all, "walk", WALK[0], WALK[1], FPS));
    idle = mixer.clipAction(THREE.AnimationUtils.subclip(all, "idle", IDLE[0], IDLE[1], FPS));
    const keepPos = rig.position.clone(), keepRot = rig.rotation.y;
    rig.position.set(0, 0, 0); rig.rotation.y = 0; rig.updateMatrixWorld(true);
    walk.play(); mixer.update(0.001); m.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(m, true);
    m.scale.multiplyScalar(HEIGHT / box.getSize(new THREE.Vector3()).y); m.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(m, true);
    const c = box.getCenter(new THREE.Vector3());
    m.position.x -= c.x; m.position.z -= c.z; m.position.y -= box.min.y;
    m.rotation.y = yawOffset;
    rig.position.copy(keepPos); rig.rotation.y = keepRot;
    ready = true;
  });

  const face = () => { rig.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2; };
  face();

  return function update(dt) {
    if (!ready) return;
    mixer.update(dt);
    if (state === "walk") {
      rig.position.x += dir * SPEED * dt;
      if ((dir > 0 && rig.position.x >= PATH.x1) || (dir < 0 && rig.position.x <= PATH.x0)) {
        state = "idle"; wait = 2.5 + Math.random() * 2;
        idle.reset().play(); walk.crossFadeTo(idle, 0.35, false);
      }
    } else {
      wait -= dt;
      if (wait <= 0) {
        dir *= -1; face(); state = "walk";
        walk.reset().play(); idle.crossFadeTo(walk, 0.35, false);
      }
    }
  };
}
