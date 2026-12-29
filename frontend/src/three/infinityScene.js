import {
  Color, Curve, CylinderGeometry, DirectionalLight, Fog, Group, InstancedMesh, Mesh, MeshPhysicalMaterial,
  MeshStandardMaterial, NeutralToneMapping, Object3D, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Scene, TubeGeometry, Vector3, WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildLibrary, buildPassages } from "./library";

const PIPE_RADIUS = 0.3;
const IDLE_SPEED = 0.45; // radians per second
const MAX_SPEED = 7;
const HALF_WIDTH = 3.9; // room the logo and its documents need at any angle
const LOGO_HEIGHT = 0.4;
const HALF_HEIGHT = 2.55;
const ARRIVAL_SECONDS = 2.2;
const SLOW_FRAME = 1 / 50; // seconds; slower than this on average and the picture is drawn less sharply
const AIR = "#0F3D2C"; // --color-header

/** A figure eight whose two strands pass in front of and behind each other at the crossing. */
class InfinityCurve extends Curve {
  getPoint(u, target = new Vector3()) {
    const t = u * Math.PI * 2;
    const scale = 2.45 / (1 + Math.sin(t) ** 2);
    return target.set(scale * Math.cos(t), scale * Math.sin(t) * Math.cos(t) * 1.3, Math.sin(t) * 0.46);
  }
}

function buildLogo(curve) {
  const logo = new Group();
  const paint = new MeshPhysicalMaterial({ color: "#ffb800", roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.22 });
  const steel = new MeshStandardMaterial({ color: "#d3dbd8", metalness: 1, roughness: 0.32 });

  const pipe = new Mesh(new TubeGeometry(curve, 320, PIPE_RADIUS, 36, true), paint);
  pipe.castShadow = pipe.receiveShadow = true;
  logo.add(pipe);

  const disc = new CylinderGeometry(0.45, 0.45, 0.085, 48);
  const bolt = new CylinderGeometry(0.034, 0.034, 0.3, 6);
  const place = new Object3D();
  for (const u of [0, 0.145, 0.355, 0.5, 0.645, 0.855]) {
    const joint = new Group();
    for (const y of [-0.055, 0.055]) {
      const flange = new Mesh(disc, steel);
      flange.position.y = y;
      flange.castShadow = flange.receiveShadow = true;
      joint.add(flange);
    }
    const bolts = new InstancedMesh(bolt, steel, 8);
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2;
      place.position.set(Math.cos(angle) * 0.385, 0, Math.sin(angle) * 0.385);
      place.updateMatrix();
      bolts.setMatrixAt(i, place.matrix);
    }
    joint.add(bolts);
    joint.position.copy(curve.getPoint(u));
    joint.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), curve.getTangent(u));
    logo.add(joint);
  }
  return logo;
}

/** Frees every geometry, material and texture under `root`. */
function release(root) {
  root.traverse((part) => {
    part.geometry?.dispose();
    for (const material of [part.material ?? []].flat()) { material.map?.dispose(); material.dispose(); }
    if (part.isInstancedMesh) part.dispose();
  });
}

/**
 * Fills `container` with the 3D document room and keeps the logo centred over `stage`, an empty element that
 * reserves its place in the page layout. Returns a function that removes it. Throws if WebGL is unavailable.
 */
export function createInfinityScene(container, stage) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const compact = window.innerWidth <= 900;
  const idle = still ? 0 : IDLE_SPEED;

  const renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, compact ? 1.5 : 1.75));
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  scene.background = new Color(AIR);
  scene.fog = new Fog(AIR, 13, 40);
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.5;
  const sun = new DirectionalLight("#fff3d6", 2.3);
  sun.position.set(-5, 9, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(compact ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 9, bottom: -9, near: 1, far: 36 });
  sun.shadow.normalBias = 0.04;
  scene.add(sun);

  const curve = new InfinityCurve();
  const logo = buildLogo(curve);
  logo.position.y = LOGO_HEIGHT;
  logo.rotation.y = -0.5;
  const passages = buildPassages(curve);
  logo.add(passages.mesh);
  const library = buildLibrary(logo.position.clone());
  scene.add(logo, library.group);

  const camera = new PerspectiveCamera(32, 1, 0.1, 90);
  const target = new Vector3(0, -0.42, 0);
  let distance = 12;
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = container;
    const box = stage.getBoundingClientRect();
    if (!width || !height || !box.width || !box.height) return;
    const slope = Math.tan((camera.fov * Math.PI) / 360);
    distance = Math.max((HALF_WIDTH * height) / (box.width * slope), (HALF_HEIGHT * height) / (box.height * slope));
    scene.fog.near = distance + 1;
    scene.fog.far = distance + 27;
    camera.aspect = width / height;
    camera.setViewOffset(width, height, width / 2 - (box.left + box.width / 2), height / 2 - (box.top + window.scrollY + box.height / 2), width, height);
    renderer.setSize(width, height);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  observer.observe(stage);

  // Scrolling or dragging pushes the logo; it then eases back to its normal turn.
  let speed = idle;
  let dragX = null;
  const limit = (value) => Math.max(-MAX_SPEED, Math.min(MAX_SPEED, value));
  const look = { x: 0, y: 0, aimX: 0, aimY: 0 };
  const onWheel = (event) => { speed = limit(speed + event.deltaY * 0.012); };
  const onDown = (event) => { dragX = event.clientX; stage.setPointerCapture(event.pointerId); };
  const onDrag = (event) => {
    if (dragX === null) return;
    const moved = (event.clientX - dragX) * 0.009;
    dragX = event.clientX;
    logo.rotation.y += moved;
    speed = limit(moved * 30);
  };
  const onUp = () => { dragX = null; };
  const onLook = (event) => {
    if (still || event.pointerType === "touch") return;
    look.aimX = (event.clientX / window.innerWidth) * 2 - 1;
    look.aimY = (event.clientY / window.innerHeight) * 2 - 1;
  };
  const listeners = { wheel: onWheel, pointerdown: onDown, pointermove: onDrag, pointerup: onUp, pointercancel: onUp };
  for (const [name, handler] of Object.entries(listeners)) stage.addEventListener(name, handler, { passive: true });
  window.addEventListener("pointermove", onLook, { passive: true });

  container.append(renderer.domElement);
  resize();
  let last = performance.now();
  let time = 0;
  let frames = 0;
  let spent = 0;
  renderer.setAnimationLoop((now) => {
    const seconds = Math.min((now - last) / 1000, 0.05);
    // The first second includes loading work, so it does not count.
    if (time > 1) { frames += 1; spent += seconds; }
    if (frames === 45) {
      const ratio = renderer.getPixelRatio();
      if (spent / frames > SLOW_FRAME && ratio > 1) renderer.setPixelRatio(Math.max(1, ratio * 0.85));
      frames = spent = 0;
    }
    last = now;
    time += seconds;
    if (dragX === null) {
      speed += (idle - speed) * (1 - Math.exp(-1.8 * seconds));
      logo.rotation.y += speed * seconds;
    }
    if (!still) {
      logo.position.y = LOGO_HEIGHT + Math.sin(time * 0.9) * 0.07;
      passages.update(time);
      library.update(time);
    }
    const follow = 1 - Math.exp(-3 * seconds);
    look.x += (look.aimX - look.x) * follow;
    look.y += (look.aimY - look.y) * follow;
    // The camera arrives from further back and higher up, once.
    const arrival = still ? 0 : (1 - Math.min(time / ARRIVAL_SECONDS, 1)) ** 3;
    camera.position.set(look.x * 1.9, distance * 0.16 - look.y * 0.8 + arrival * 4, distance + arrival * 8);
    camera.lookAt(target);
    renderer.render(scene, camera);
  });

  return () => {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    for (const [name, handler] of Object.entries(listeners)) stage.removeEventListener(name, handler);
    window.removeEventListener("pointermove", onLook);
    release(scene);
    sun.shadow.dispose();
    environment.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
}
