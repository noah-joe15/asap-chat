// Stylised worker character, built procedurally. About 1.75 m tall, feet at y = 0, faces +Z.
import * as THREE from 'three';

const std = (color, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness });

// Smooth tube through elliptical rings [y, halfWidth, halfDepth, x, z], listed bottom to top.
function loft(rings, mat, seg = 24) {
  const pos = [], idx = [];
  for (const [y, rx, rz, x = 0, z = 0] of rings)
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      pos.push(x + Math.sin(a) * rx, y, z + Math.cos(a) * rz);
    }
  for (let r = 0; r < rings.length - 1; r++)
    for (let i = 0; i < seg; i++) {
      const a = r * seg + i, b = r * seg + (i + 1) % seg;
      idx.push(a, b, a + seg, b, b + seg, a + seg);
    }
  for (const r of [0, rings.length - 1]) { // end caps
    const [y, , , x = 0, z = 0] = rings[r], c = pos.length / 3;
    pos.push(x, y, z);
    for (let i = 0; i < seg; i++) {
      const a = r * seg + i, b = r * seg + (i + 1) % seg;
      r ? idx.push(c, a, b) : idx.push(c, b, a);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
}

export function createAvatar() {
  const suit = std('#1f3d2f'), seam = std('#2a4d3c'), skin = std('#6b4230', 0.65),
    hair = std('#120d0a', 1), leather = std('#4b2c1c', 0.6), sole = std('#1c130e'),
    shirt = std('#111111'), gold = std('#b59a45', 0.5), white = std('#e8e2da'), lip = std('#59302a');
  const root = new THREE.Group(); root.name = 'Avatar';

  const add = (p, m, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); m.castShadow = true; p.add(m); return m; };
  const box = (p, w, h, d, mat, x, y, z) => add(p, new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), x, y, z);
  const ball = (p, r, mat, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const m = add(p, new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), mat), x, y, z);
    m.scale.set(sx, sy, sz); return m;
  };

  // Torso, waistband, collar, neck
  root.add(loft([[0.86, .155, .105], [0.95, .17, .115], [1.04, .145, .10], [1.18, .165, .11],
    [1.32, .20, .12], [1.42, .21, .105], [1.48, .13, .08], [1.51, .065, .06]], suit));
  root.add(loft([[1.02, .153, .108], [1.07, .151, .106]], seam));
  root.add(loft([[1.47, .055, .055], [1.60, .05, .052]], skin));
  box(root, .06, .07, .01, shirt, 0, 1.465, .083).rotation.x = -.35;
  for (const s of [-1, 1]) {
    const c = box(root, .045, .11, .014, seam, s * .052, 1.465, .092);
    c.rotation.set(-.35, 0, s * .6);
    box(root, .095, .10, .012, seam, s * .09, 1.29, .117);                 // chest pockets
    box(root, .10, .028, .016, suit, s * .09, 1.345, .12);
    box(root, .10, .15, .012, seam, s * .08, .92, -.112);                  // back pockets
  }
  box(root, .012, .50, .008, seam, 0, 1.17, .118);                          // placket
  add(root, new THREE.Mesh(new THREE.TorusGeometry(.022, .004, 8, 24), gold), .095, 1.40, .117);
  box(root, .08, .008, .004, gold, .095, 1.366, .125);                      // chest emblem

  // Head
  const head = new THREE.Group(); head.position.y = 1.65; root.add(head);
  ball(head, .095, skin, 0, 0, 0, .92, 1.18, 1);
  const cap = add(head, new THREE.Mesh(new THREE.SphereGeometry(.099, 32, 16, 0, Math.PI * 2, 0, Math.PI * .46), hair), 0, .012, -.006);
  cap.scale.set(.94, 1.17, 1.03); cap.rotation.x = -.38;
  ball(head, .052, hair, 0, -.068, .042, 1.15, .75, 1);                     // beard
  ball(head, .017, skin, 0, -.014, .096, 1, 1.4, 1);                        // nose
  ball(head, .02, lip, 0, -.052, .09, 1.2, .35, .5);
  for (const s of [-1, 1]) {
    ball(head, .011, white, s * .032, .012, .083, 1.4, .7, .7);
    ball(head, .006, hair, s * .032, .012, .091);
    box(head, .036, .007, .008, hair, s * .033, .032, .09);
    ball(head, .022, skin, s * .088, -.005, 0, .5, 1.2, .9);
  }

  // Limbs hang from pivot groups so they can swing.
  const arms = [], legs = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * .205, 1.41, 0); arm.rotation.z = s * .13;
    root.add(arm); arms.push(arm);
    ball(arm, .055, suit, 0, -.025, 0);
    arm.add(loft([[-.56, .032, .033], [-.30, .045, .046], [-.14, .052, .054], [0, .062, .062]], suit));
    arm.add(loft([[-.57, .036, .037], [-.53, .036, .037]], seam));
    arm.add(loft([[-.72, .012, .02], [-.68, .022, .038], [-.62, .025, .037], [-.56, .022, .027]], skin));
    ball(arm, .016, skin, -s * .012, -.62, .034, 1, 2, 1);                  // thumb
    if (s === 1) { // watch on the left wrist
      arm.add(loft([[-.595, .027, .034], [-.57, .027, .034]], std('#8a5a2b')));
      ball(arm, .022, sole, .027, -.582, 0, .4, 1, 1);
    }

    const leg = new THREE.Group(); leg.position.set(s * .09, .93, 0); root.add(leg); legs.push(leg);
    leg.add(loft([[-.74, .058, .062, s * .035], [-.70, .07, .072, s * .032], [-.45, .068, .072, s * .022],
      [-.22, .08, .085, s * .008], [0, .085, .10]], suit));
    box(leg, .02, .14, .09, seam, s * .093, -.38, 0);                       // cargo pocket
    const boot = new THREE.Group(); boot.position.set(s * .035, -.93, 0); leg.add(boot);
    boot.add(loft([[.03, .065, .13, 0, .045], [.08, .064, .115, 0, .035], [.11, .062, .08, 0, .005],
      [.21, .06, .065]], leather));
    boot.add(loft([[0, .072, .14, 0, .045], [.032, .072, .14, 0, .045]], sole));
    for (let i = 0; i < 4; i++) box(boot, .055, .007, .008, sole, 0, .10 + i * .022, .105 - i * .012);
  }

  root.userData.walk = (t, amount) => {
    const a = Math.sin(t * 8) * .45 * amount;
    legs[0].rotation.x = a; legs[1].rotation.x = -a;
    arms[0].rotation.x = -a * .8; arms[1].rotation.x = a * .8;
  };
  return root;
}
