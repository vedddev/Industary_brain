import {
  CanvasTexture, Color, DirectionalLight, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, NeutralToneMapping,
  Path, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, Shape, SRGBColorSpace, Vector2, WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const IDLE_SPEED = 0.5; // radians per second
const MAX_SPEED = 7;
const HALF_WIDTH = 2.85; // room the logo and its pages need
const HALF_HEIGHT = 2.35;

// The same outline as components/Logo.jsx, in its 64-unit square. The bevel is that logo's 3-unit outline.
const OUTLINE = [[20.5, 11], [43.5, 11], [55, 31], [43.5, 51], [31, 51], [20, 59], [20, 50.2], [9, 31]];
const CENTRE = [32, 33];
const UNIT = 0.058;

const PAGES = [
  { type: "PDF", color: "#e2503f", at: [-2.05, 1.2, -0.9], turn: 0.32, size: 1.1 },
  { type: "DOCX", color: "#3569d6", at: [2.1, 0.75, -1.1], turn: -0.34, size: 1.15 },
  { type: "CSV", color: "#12915a", at: [-1.95, -1.25, 0.5], turn: 0.26, size: 0.92 },
  { type: "TXT", color: "#66736d", at: [1.85, -1.35, 0.6], turn: -0.24, size: 0.86 },
];

function logoGeometry() {
  const points = OUTLINE.map(([x, y]) => new Vector2(x - CENTRE[0], CENTRE[1] - y));
  const shape = new Shape();
  points.forEach((corner, i) => {
    const towards = (other) => corner.clone().add(other.clone().sub(corner).setLength(2));
    const start = towards(points.at(i - 1));
    const end = towards(points[(i + 1) % points.length]);
    if (i) shape.lineTo(start.x, start.y); else shape.moveTo(start.x, start.y);
    shape.quadraticCurveTo(corner.x, corner.y, end.x, end.y);
  });
  shape.closePath();
  shape.holes.push(new Path().absarc(0, CENTRE[1] - 31, 12.5, 0, Math.PI * 2));
  const geometry = new ExtrudeGeometry(shape, { depth: 9, bevelSize: 3, bevelThickness: 3, bevelSegments: 10, curveSegments: 40 });
  geometry.translate(0, 0, -4.5);
  return geometry.scale(UNIT, UNIT, UNIT);
}

/** A sheet of paper with its file type, a few lines (or cells, for CSV) and one passage marked. */
function pageTexture({ type, color }) {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 400;
  const draw = canvas.getContext("2d");
  const box = (x, y, width, height, radius, fill) => { draw.fillStyle = fill; draw.beginPath(); draw.roundRect(x, y, width, height, radius); draw.fill(); };
  draw.shadowColor = "rgb(20 40 60 / .22)";
  draw.shadowBlur = 26;
  draw.shadowOffsetY = 12;
  box(30, 24, 260, 340, 24, "#ffffff");
  draw.shadowColor = "transparent";
  draw.font = "700 30px 'Schibsted Grotesk', 'Segoe UI', sans-serif";
  box(54, 50, draw.measureText(type).width + 28, 48, 14, color);
  draw.fillStyle = "#ffffff";
  draw.textBaseline = "middle";
  draw.fillText(type, 68, 76);
  for (let row = 0; row < 7; row += 1) {
    const y = 126 + row * 31;
    if (row === 3) box(46, y - 8, 226, 28, 8, "#ffe169");
    const ink = row === 3 ? "#8a6d00" : "#d3dcd8";
    if (type === "CSV") for (let x = 54; x < 250; x += 70) box(x, y, 54, 12, 6, ink);
    else box(54, y, [204, 180, 196, 188, 204, 150, 110][row], 12, 6, ink);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/**
 * Draws the turning logo inside `stage`, which also takes the drag that turns it. `color` is any CSS colour.
 * Returns a function that removes it. Throws if WebGL is unavailable.
 */
export function createLogoScene(stage, color) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const idle = still ? 0 : IDLE_SPEED;
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.toneMapping = NeutralToneMapping;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.75;
  const sun = new DirectionalLight("#ffffff", 1.8);
  sun.position.set(-4, 6, 7);
  scene.add(sun);

  const logo = new Group();
  logo.add(new Mesh(logoGeometry(), new MeshPhysicalMaterial({ color: new Color(color), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12 })));
  logo.rotation.set(0.12, -0.55, 0);
  const pages = PAGES.map((page) => {
    const sheet = new Mesh(new PlaneGeometry(page.size, page.size * 1.25), new MeshBasicMaterial({ map: pageTexture(page), transparent: true, toneMapped: false }));
    sheet.position.set(...page.at);
    sheet.rotation.set(0, page.turn, -page.turn * 0.3);
    return sheet;
  });
  scene.add(logo, ...pages);

  const camera = new PerspectiveCamera(30, 1, 0.1, 60);
  let distance = 10;
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = stage;
    if (!width || !height) return;
    const slope = Math.tan((camera.fov * Math.PI) / 360);
    distance = Math.max(HALF_HEIGHT / slope, (HALF_WIDTH * height) / (width * slope)) + 0.6;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(stage);

  // Dragging pushes the logo; it then eases back to its normal turn.
  let speed = idle;
  let dragX = null;
  const look = { x: 0, y: 0, aimX: 0, aimY: 0 };
  const onDown = (event) => { dragX = event.clientX; stage.setPointerCapture(event.pointerId); };
  const onDrag = (event) => {
    if (dragX === null) return;
    const moved = (event.clientX - dragX) * 0.009;
    dragX = event.clientX;
    logo.rotation.y += moved;
    speed = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, moved * 30));
  };
  const onUp = () => { dragX = null; };
  const onLook = (event) => {
    if (still || event.pointerType === "touch") return;
    look.aimX = (event.clientX / window.innerWidth) * 2 - 1;
    look.aimY = (event.clientY / window.innerHeight) * 2 - 1;
  };
  const listeners = { pointerdown: onDown, pointermove: onDrag, pointerup: onUp, pointercancel: onUp };
  for (const [name, handler] of Object.entries(listeners)) stage.addEventListener(name, handler, { passive: true });
  window.addEventListener("pointermove", onLook, { passive: true });

  stage.append(renderer.domElement);
  resize();
  let last = performance.now();
  let time = 0;
  renderer.setAnimationLoop((now) => {
    const seconds = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += seconds;
    if (dragX === null) {
      speed += (idle - speed) * (1 - Math.exp(-1.8 * seconds));
      logo.rotation.y += speed * seconds;
    }
    if (!still) {
      logo.position.y = Math.sin(time * 0.9) * 0.06;
      pages.forEach((sheet, i) => { sheet.position.y = PAGES[i].at[1] + Math.sin(time * 0.8 + i * 1.7) * 0.09; });
    }
    const follow = 1 - Math.exp(-3 * seconds);
    look.x += (look.aimX - look.x) * follow;
    look.y += (look.aimY - look.y) * follow;
    camera.position.set(look.x * 0.9, -look.y * 0.5, distance);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  });

  return () => {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    for (const [name, handler] of Object.entries(listeners)) stage.removeEventListener(name, handler);
    window.removeEventListener("pointermove", onLook);
    scene.traverse(({ geometry, material }) => { geometry?.dispose(); material?.map?.dispose(); material?.dispose(); });
    environment.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
}
