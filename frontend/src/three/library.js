import {
  BoxGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial,
  Object3D, PlaneGeometry, Quaternion, RingGeometry, SRGBColorSpace, Vector3,
} from "three";

const FLOOR = -2.45;
const ANSWER_HEIGHT = -1.5;
const INK = "#17382c";
const MARK = "#ffc61a";
const FONT = "'Schibsted Grotesk', 'Segoe UI', sans-serif";

// The file types the app accepts; keep in step with UPLOAD_EXTENSIONS in utils/uploads.js.
const TYPES = [
  { name: "PDF", color: "#c8372d" },
  { name: "DOCX", color: "#2b62b8" },
  { name: "CSV", color: "#1d8a54" },
  { name: "TXT", color: "#5b6b64" },
  { name: "MD", color: INK },
];

/** The same shuffle every visit, so the room always looks the way it was checked. */
function seeded(seed) {
  let state = seed;
  return () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
}

function texture(width, height, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const draw = canvas.getContext("2d");
  draw.fillStyle = "#fdfefd";
  draw.fillRect(0, 0, width, height);
  paint(draw);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** First page of a file: its type on a coloured band, then rows of text (or cells, for CSV) with one passage marked. */
const pageTexture = ({ name, color }, variant) => texture(256, 356, (draw) => {
  draw.fillStyle = color;
  draw.fillRect(0, 0, 256, 84);
  draw.fillStyle = "#ffffff";
  draw.font = `600 58px ${FONT}`;
  draw.textBaseline = "middle";
  draw.fillText(name, 20, 45);
  const marked = 2 + variant;
  for (let row = 0; row < 11; row += 1) {
    const y = 108 + row * 21;
    if (row === marked) { draw.fillStyle = MARK; draw.fillRect(12, y - 6, 232, 20); }
    draw.fillStyle = row === marked ? INK : "#a9b9b1";
    if (name === "CSV") for (let x = 20; x < 230; x += 56) draw.fillRect(x, y, 26 + ((row * 13 + x) % 18), 8);
    else draw.fillRect(20, y, 130 + ((row * 47 + variant * 23) % 86), 8);
  }
});

/** The answer: the three sources it cites, along the top where their strings arrive, then a few lines of text. */
const answerTexture = () => texture(1024, 380, (draw) => {
  draw.fillStyle = INK;
  draw.font = `600 58px ${FONT}`;
  draw.textBaseline = "middle";
  draw.fillText("Answer", 48, 184);
  draw.fillStyle = "#8fa39a";
  [[48, 240, 890], [48, 280, 820], [48, 320, 560]].forEach(([x, y, width]) => draw.fillRect(x, y, width, 14));
  TYPES.slice(0, 3).forEach(({ name, color }, i) => {
    const x = 48 + i * 316;
    draw.fillStyle = color;
    draw.fillRect(x, 32, 292, 84);
    draw.fillStyle = MARK;
    draw.fillRect(x, 32, 76, 84);
    draw.fillStyle = INK;
    draw.fillText(String(i + 1), x + 24, 76);
    draw.fillStyle = "#ffffff";
    draw.fillText(name, x + 98, 76);
  });
});

/** Many boxes drawn as one object. Each entry is { at, size, color, turn }. */
function boxes(entries, material) {
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), material, entries.length);
  const matrix = new Matrix4();
  const color = new Color();
  entries.forEach((entry, i) => {
    matrix.compose(entry.at, entry.turn, entry.size);
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, color.set(entry.color));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Shelves of binders in an arc behind the logo, and piles of paper on the floor. */
function buildShelves() {
  const random = seeded(41);
  const up = new Vector3(0, 1, 0);
  const frame = [];
  const files = [];
  const width = 3.7;
  const levels = 6;
  const rise = 1.12;
  const quiet = ["#2f7553", "#418a66", "#256347", "#74ab8e", "#1f5a43", "#93c0a7"];
  for (let unit = -4; unit <= 4; unit += 1) {
    const angle = unit * 0.37;
    const turn = new Quaternion().setFromAxisAngle(up, -angle);
    const put = (list, x, y, z, size, color) => {
      const point = new Vector3(x, y, z).applyAxisAngle(up, -angle);
      point.add(new Vector3(Math.sin(angle) * 10.8, FLOOR, -Math.cos(angle) * 10.8 + 1.2));
      list.push({ at: point, turn, size: new Vector3(...size), color });
    };
    for (const side of [-1, 1]) put(frame, (side * width) / 2, 3.45, 0, [0.1, 6.9, 0.9], "#1f5a43");
    put(frame, 0, 3.45, -0.43, [width, 6.9, 0.04], "#0f3d2c");
    for (let level = 0; level <= levels; level += 1) put(frame, 0, 0.1 + level * rise, 0, [width, 0.08, 0.9], "#1f5a43");
    for (let level = 0; level < levels; level += 1) {
      let x = -width / 2 + 0.12;
      while (x < width / 2 - 0.34) {
        const thick = 0.13 + random() * 0.15;
        if (random() > 0.09) {
          const tall = 0.72 + random() * 0.24;
          // Bright files stay low, clear of the headline.
          const pick = random();
          const color = level < 4 && pick > 0.93 ? "#ffb800" : level < 4 && pick > 0.84 ? "#eef4f1" : quiet[Math.floor(random() * quiet.length)];
          const y = 0.14 + level * rise;
          put(files, x + thick / 2, y + tall / 2, 0.08, [thick * 0.93, tall, 0.62], color);
          put(files, x + thick / 2, y + tall * 0.68, 0.395, [thick * 0.6, 0.2, 0.012], level < 4 ? "#dfe9e4" : "#6b9c8a");
        }
        x += thick;
      }
    }
  }
  for (const [x, z, sheets] of [[-4.9, -1.6, 15], [-5.7, -0.5, 8], [4.8, -2.2, 19], [5.9, -1.3, 10], [7.6, -2.6, 14], [-7.4, -2.6, 20], [3.9, -3.6, 9]]) {
    for (let i = 0; i < sheets; i += 1) {
      const turn = new Quaternion().setFromEuler(new Euler(0, 0.3 * x + (random() - 0.5) * 0.35, 0));
      files.push({
        at: new Vector3(x + (random() - 0.5) * 0.08, FLOOR + 0.045 + i * 0.09, z), turn, size: new Vector3(0.95, 0.075, 1.25),
        color: i % 6 === 4 ? "#ffb800" : i % 5 === 2 ? "#418a66" : "#eef4f1",
      });
    }
  }
  const material = new MeshStandardMaterial({ roughness: 0.6 });
  const group = new Group();
  group.add(boxes(frame, material), boxes(files, material));
  return group;
}

/** Pieces of text that ride round the logo. Add the mesh to the logo so they turn together. */
export function buildPassages(curve, count = 30) {
  const material = new MeshStandardMaterial({ roughness: 0.6 });
  const mesh = new InstancedMesh(new BoxGeometry(0.34, 0.19, 0.018), material, count);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const color = new Color();
  for (let i = 0; i < count; i += 1) mesh.setColorAt(i, color.set(i % 5 === 0 ? "#d8402f" : i % 5 === 2 ? "#2f6fd0" : "#ffffff"));
  const point = new Vector3();
  const along = new Vector3();
  const out = new Vector3();
  const across = new Vector3();
  const matrix = new Matrix4();
  const update = (time) => {
    for (let i = 0; i < count; i += 1) {
      const u = (i / count + time * 0.035) % 1;
      curve.getPoint(u, point);
      curve.getTangent(u, along);
      out.set(0, 0, i % 2 ? -1 : 1).addScaledVector(along, -(i % 2 ? -along.z : along.z)).normalize();
      across.crossVectors(out, along);
      matrix.makeBasis(along, across, out).setPosition(point.addScaledVector(out, 0.48));
      mesh.setMatrixAt(i, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return { mesh, update };
}

/** The room: shelves of files, documents flying into the logo, and an answer tied to its three sources. */
export function buildLibrary(centre) {
  const group = new Group();
  group.add(buildShelves());

  const steel = new MeshStandardMaterial({ color: "#a9bdb5", roughness: 0.36, metalness: 0.85 });
  const yellow = new MeshStandardMaterial({ color: "#ffb800", roughness: 0.42 });
  const flat = (geometry, material, height) => {
    const mesh = new Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = FLOOR + height;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  flat(new PlaneGeometry(140, 140), new MeshStandardMaterial({ color: "#1f5a43", roughness: 0.62, metalness: 0.1 }), 0);
  flat(new RingGeometry(3.05, 3.17, 96), yellow, 0.012);
  const solid = (geometry, material) => {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  solid(new CylinderGeometry(2.3, 2.45, 0.3, 80), steel).position.y = FLOOR + 0.15;

  const sheet = new PlaneGeometry(0.86, 1.196, 12, 1);
  const points = sheet.attributes.position;
  for (let i = 0; i < points.count; i += 1) points.setZ(i, Math.cos(points.getX(i) * 3) * 0.12);
  sheet.computeVertexNormals();
  const papers = TYPES.map((type, i) => new MeshStandardMaterial({ map: pageTexture(type, i), roughness: 0.75, side: DoubleSide }));

  // Documents leave the shelves on both sides and shrink into the logo.
  const arrivals = Array.from({ length: 10 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    return {
      mesh: solid(sheet, papers[i % 5]), phase: i / 10, side,
      from: new Vector3(side * (6.2 + (i % 3) * 1.1), -0.9 + (i % 4) * 0.65, -6.5),
      bend: new Vector3(side * (4.6 + (i % 3) * 0.5), 0.2 + (i % 3) * 0.5, -0.6),
    };
  });

  // The cited documents hang in front, each tied to its numbered source on the answer.
  const answer = solid(new BoxGeometry(2.7, 1.002, 0.05), [steel, steel, steel, steel, new MeshStandardMaterial({ map: answerTexture(), roughness: 0.7 }), steel]);
  answer.position.set(0, ANSWER_HEIGHT, 2.75);
  answer.rotation.x = -0.2;
  const thread = new CylinderGeometry(0.014, 0.014, 1, 6);
  const cited = [[-3.15, 0.35, 1.2, 0.35], [3.2, 0.4, 1, -0.35], [2.75, -1.2, 2.1, -0.3]].map(([x, y, z, turn], i) => ({
    mesh: solid(sheet, papers[i]), string: solid(thread, yellow), home: new Vector3(x, y, z), turn,
    end: new Vector3(-1.123 + i * 0.833, 0.501, 0), // top edge, above its number
  }));

  const start = new Vector3();
  const end = new Vector3();
  const update = (time) => {
    for (const { mesh, phase, side, from, bend } of arrivals) {
      const t = (phase + time * 0.055) % 1;
      const k = 1 - t;
      mesh.position.set(0, 0, 0).addScaledVector(from, k * k).addScaledVector(bend, 2 * k * t).addScaledVector(centre, t * t);
      mesh.rotation.set(Math.sin(time * 0.6 + phase * 20) * 0.18, -side * (0.25 + t * 0.7), Math.sin(time * 0.5 + phase * 30) * 0.22);
      mesh.scale.setScalar(Math.max(0.001, Math.min(1, t / 0.12, k / 0.4)));
    }
    answer.position.y = ANSWER_HEIGHT + Math.sin(time * 0.8) * 0.03;
    answer.updateMatrixWorld();
    cited.forEach(({ mesh, string, home, turn, end: tag }, i) => {
      mesh.position.set(home.x, home.y + Math.sin(time * 0.7 + i * 2) * 0.07, home.z);
      mesh.rotation.set(0, turn + Math.sin(time * 0.4 + i) * 0.08, Math.sin(time * 0.5 + i * 1.7) * 0.05);
      mesh.updateMatrixWorld();
      // From the marked passage (row 2 + i of the page) to the tag.
      start.set(0, 0.598 - ((112 + (2 + i) * 21) / 356) * 1.196, 0.13).applyMatrix4(mesh.matrixWorld);
      answer.localToWorld(end.copy(tag));
      string.position.copy(start).lerp(end, 0.5);
      string.scale.y = start.distanceTo(end);
      string.quaternion.setFromUnitVectors(Object3D.DEFAULT_UP, end.sub(start).normalize());
    });
  };
  update(0);
  return { group, update };
}
