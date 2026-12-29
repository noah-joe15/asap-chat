// Wooden cargo crate, built procedurally. Units are metres, origin at floor centre.
import * as THREE from 'three';

function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Grain runs along the texture's X axis.
function wood(base, seed) {
  const r = rng(seed);
  return canvasTexture(512, 128, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = r() > 0.4 ? `rgba(45,28,14,${r() * 0.35})` : `rgba(215,190,150,${r() * 0.2})`;
      g.lineWidth = 0.5 + r() * 2;
      const x = r() * w, y = r() * h, len = 40 + r() * 300;
      g.beginPath(); g.moveTo(x, y);
      g.bezierCurveTo(x + len / 3, y + r() * 6 - 3, x + len * 0.66, y + r() * 6 - 3, x + len, y);
      g.stroke();
    }
    for (let i = 0; i < 2; i++) {
      g.fillStyle = 'rgba(50,30,15,0.55)';
      g.beginPath(); g.ellipse(r() * w, r() * h, 9, 5, 0, 0, Math.PI * 2); g.fill();
    }
  });
}

function stencil(lines, w, h) {
  return canvasTexture(w, h, (g) => {
    g.fillStyle = 'rgba(28,20,12,0.88)';
    g.font = `bold ${(h / lines.length) * 0.82}px "Arial Narrow", Impact, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((s, i) => g.fillText(s, w / 2, (h / lines.length) * (i + 0.5), w));
    g.globalCompositeOperation = 'destination-out'; // stencil bridges and wear
    const r = rng(7);
    for (let i = 0; i < 500; i++) g.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 3);
  });
}

export function createCrate({ lot = 'LOT 44-B', label = ['CARGO', 'FRAGILE'] } = {}) {
  const S = 1.0, H = S / 2, FOOT = 0.05, T = 0.035, F = 0.11;
  const mats = ['#8a6a48', '#80603f', '#937351', '#765838'].map(
    (c, i) => new THREE.MeshStandardMaterial({ map: wood(c, 11 + i * 97), roughness: 0.9 }));
  const iron = new THREE.MeshStandardMaterial({ color: '#4a3a31', metalness: 0.75, roughness: 0.55 });

  const crate = new THREE.Group(); crate.name = 'Crate';
  const body = new THREE.Group(); body.position.y = FOOT + H; crate.add(body);

  function mesh(parent, geo, mat, x, y, z, rz = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.rotation.z = rz;
    m.castShadow = m.receiveShadow = true;
    parent.add(m); return m;
  }
  const box = (p, w, h, d, mat, x, y, z, rz) => mesh(p, new THREE.BoxGeometry(w, h, d), mat, x, y, z, rz);
  const rivet = (p, x, y, z) => mesh(p, new THREE.SphereGeometry(0.014, 10, 8), iron, x, y, z);

  // Dark inner core so gaps between planks read as shadow.
  const dark = new THREE.MeshStandardMaterial({ color: '#2b1d10', roughness: 1 });
  box(body, S - 0.08, S - 0.08, S - 0.08, dark, 0, 0, 0);

  // Each face is built flat, facing +Z, then rotated into place.
  function face(name, rx, ry, { slope = 1, brackets = false } = {}) {
    const holder = new THREE.Group(); holder.name = name;
    holder.rotation.set(rx, ry, 0); body.add(holder);
    const g = new THREE.Group(); g.position.z = H - T; holder.add(g);

    const inner = S - 2 * F, n = 6, ph = inner / n;
    for (let i = 0; i < n; i++)
      box(g, inner, ph - 0.006, T, mats[(i + name.length) % 4], 0, -inner / 2 + ph * (i + 0.5), 0);

    const fz = T * 0.75;
    for (const s of [-1, 1]) {
      box(g, S - 2 * F, F, T, mats[1], 0, s * (H - F / 2), fz);            // rails
      const stile = box(g, S, F, T, mats[3], s * (H - F / 2), 0, fz, Math.PI / 2);
      stile.scale.z = 1.04;
    }
    const len = Math.hypot(inner, inner) - F * 0.8;
    box(g, len, F * 0.85, T * 0.8, mats[2], 0, 0, T * 0.65, slope * Math.PI / 4);

    const z = fz + T / 2;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const cx = sx * H, cy = sy * H;
      if (brackets) { // L-shaped corner iron with a tab
        box(g, 0.17, 0.065, 0.012, iron, cx - sx * 0.085, cy - sy * 0.095, z + 0.006);
        box(g, 0.065, 0.19, 0.012, iron, cx - sx * 0.0325, cy - sy * 0.095, z + 0.006);
        [[0.14, 0.095], [0.033, 0.03], [0.033, 0.16]].forEach(
          ([dx, dy]) => rivet(g, cx - sx * dx, cy - sy * dy, z + 0.012));
      } else {
        box(g, 0.085, 0.085, 0.012, iron, cx - sx * 0.0425, cy - sy * 0.0425, z + 0.006);
        rivet(g, cx - sx * 0.04, cy - sy * 0.04, z + 0.012);
      }
    }
    return g;
  }

  const front = face('front', 0, 0, { brackets: true });
  face('back', 0, Math.PI, { brackets: true });
  const right = face('right', 0, Math.PI / 2, { slope: -1 });
  const left = face('left', 0, -Math.PI / 2, { slope: -1 });
  face('top', -Math.PI / 2, 0);
  face('bottom', Math.PI / 2, 0);

  // Stencil decals sit just above the brace.
  function decal(tex, w, h, x, y) {
    const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 1 });
    mesh(front, new THREE.PlaneGeometry(w, h), m, x, y, T * 1.3);
  }
  decal(stencil([lot], 512, 128), 0.42, 0.105, -0.16, 0.27);
  decal(stencil(label, 512, 256), 0.36, 0.18, 0.17, -0.24);

  // Iron drop handles on both sides.
  for (const side of [right, left]) {
    const z = T * 1.25;
    box(side, 0.27, 0.07, 0.025, iron, 0, 0.19, z + 0.005);
    for (const s of [-1, 1]) {
      rivet(side, s * 0.11, 0.19, z + 0.02);
      box(side, 0.026, 0.12, 0.026, iron, s * 0.11, 0.12, z + 0.035);
    }
    box(side, 0.246, 0.028, 0.028, iron, 0, 0.06, z + 0.035);
  }

  // Feet
  for (const x of [-1, 1]) for (const z of [-1, 1])
    box(crate, 0.11, FOOT, 0.11, mats[3], x * (H - 0.1), FOOT / 2, z * (H - 0.1));

  return crate;
}
