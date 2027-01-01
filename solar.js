// Background solar system. Sizes and distances are NOT to scale, so everything stays visible.
// Earth and Moon maps are from the three.js examples; the other surfaces are generated here.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

const hash = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
function noise(x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    const s = t => t * t * (3 - 2 * t), u = s(x - X), v = s(y - Y), w = s(z - Z), mix = (a, b, t) => a + (b - a) * t;
    const at = (i, j, k) => hash(X + i, Y + j, Z + k);
    return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v),
        mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v), w);
}
const fbm = (x, y, z) => noise(x, y, z) * .55 + noise(x * 2.3, y * 2.3, z * 2.3) * .28 + noise(x * 5.1, y * 5.1, z * 5.1) * .17;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function ramp(colors, t) {
    const p = Math.max(0, Math.min(.999, t)) * (colors.length - 1), i = Math.floor(p);
    return colors[i].map((c, n) => c + (colors[i + 1][n] - c) * (p - i));
}
// Painted on the sphere itself, so there is no seam. bands = gas giant stripes.
function surface(hex, { scale = 3, bands = 0, warp = .15, spot = false, caps = false } = {}) {
    const W = 256, H = 128, canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    const g = canvas.getContext("2d"), image = g.createImageData(W, H), colors = hex.map(rgb);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const lat = (j / H - .5) * Math.PI, lon = i / W * Math.PI * 2;
        const x = Math.cos(lat) * Math.cos(lon), y = Math.sin(lat), z = Math.cos(lat) * Math.sin(lon);
        const n = fbm(x * scale + 7, y * scale + 3, z * scale + 5);
        let t = bands ? .5 + .45 * Math.sin((y + (n - .5) * warp) * bands) + (n - .5) * .3 : (n - .5) * 1.9 + .5;
        let c = ramp(colors, t);
        if (spot) { const d = Math.hypot((lon - 2) / .38, (lat - .36) / .15); if (d < 1) c = ramp([rgb("#c4522f"), rgb("#d98a62")], d * d); }
        if (caps && Math.abs(y) > .9 + (n - .5) * .1) c = [236, 232, 228];
        image.data.set([...c, 255], (j * W + i) * 4);
    }
    g.putImageData(image, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}
const loader = new THREE.TextureLoader();
const photo = file => { const t = loader.load(new URL(`./textures/${file}`, import.meta.url).href); t.colorSpace = THREE.SRGBColorSpace; return t; };
const sphere = new THREE.SphereGeometry(1, 48, 32);
const ball = map => new THREE.Mesh(sphere, new THREE.MeshStandardMaterial({ map, roughness: 1 }));
const rock = tint => surface(tint, { scale: 4 });

// name, orbit (0-1), size, map, moons as [size, distance in planet radii, colors]
const planets = [
    ["Mercury", .16, 5, () => surface(["#55504c", "#8d857d", "#bcb4aa"], { scale: 5 }), []],
    ["Venus", .25, 8, () => surface(["#b98a45", "#e3bd75", "#f6e3b4"], { bands: 9, warp: 1.1 }), []],
    ["Earth", .35, 9, () => photo("earth.jpg"), [[.28, 2.1]]],
    ["Mars", .45, 7, () => surface(["#6e2f1d", "#b4532f", "#dc8a55"], { caps: true }), [[.2, 1.8, "#8a7a6e"], [.15, 2.5, "#a09284"]]],
    ["Jupiter", .60, 20, () => surface(["#8c5d3f", "#c99c72", "#ead9bd", "#b07a55", "#efe5d0"], { bands: 17, warp: .25, spot: true }), [[.12, 1.5, "#e8d36a"], [.1, 1.9, "#d9d2c3"], [.17, 2.35, "#9b8d7c"], [.15, 2.8, "#6f665c"]]],
    ["Saturn", .74, 17, () => surface(["#b39563", "#d9c08a", "#efe0b5", "#c9ab74"], { bands: 14, warp: .15 }), [[.09, 2.7, "#d8d8d8"], [.1, 3.0, "#cfc8bc"], [.19, 3.4, "#d39a45"], [.11, 3.9, "#b8ab98"]]],
    ["Uranus", .87, 12, () => surface(["#7fc4cf", "#a4dde2", "#c6eef0"], { bands: 5, warp: .4 }), [[.11, 1.6, "#c9c9c9"], [.1, 2.0, "#8f8f8f"], [.13, 2.4, "#bdb3aa"], [.12, 2.8, "#a89f98"]]],
    ["Neptune", .98, 12, () => surface(["#1f3f9e", "#3566cf", "#6f9ce8"], { bands: 7, warp: .7 }), [[.2, 1.8, "#d8c8c0"], [.08, 2.6, "#999999"]]]
];

export function startSolarSystem() {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    const canvas = renderer.domElement;
    canvas.className = "solar";
    canvas.setAttribute("aria-hidden", "true");
    document.body.prepend(canvas);
    const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -5000, 5000);
    const light = new THREE.PointLight("#fff4df", 2.6, 0, 0);
    const fill = new THREE.DirectionalLight("#dce6ff", 1.3); // lifts the side facing you
    fill.position.set(-.3, .4, 1);
    scene.add(light, fill, new THREE.AmbientLight("#8899bb", .6));

    const sun = new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ map: surface(["#c84a00", "#ff8c0a", "#ffc229", "#fff0a0"], { scale: 8 }) }));
    const glow = document.createElement("canvas");
    glow.width = glow.height = 128;
    const g = glow.getContext("2d"), fade = g.createRadialGradient(64, 64, 18, 64, 64, 64);
    fade.addColorStop(0, "#ffb733cc"); fade.addColorStop(1, "#ff8a0000");
    g.fillStyle = fade; g.fillRect(0, 0, 128, 128);
    const corona = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(glow), blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(sun, corona);

    const bodies = planets.map(([name, orbit, size, map, moons], index) => {
        const group = new THREE.Group(), tilt = new THREE.Group(), planet = ball(map());
        tilt.rotation.set(.35, 0, name === "Uranus" ? 1.7 : .18);
        tilt.add(planet); group.add(tilt); scene.add(group);
        if (name === "Saturn") {
            const bands = document.createElement("canvas");
            bands.width = 256; bands.height = 1;
            const c = bands.getContext("2d");
            for (let x = 0; x < 256; x++) {
                c.fillStyle = x > 165 && x < 182 ? "#0000" : `rgba(${215 + hash(x, 1, 1) * 30},${190 + hash(x, 1, 1) * 30},150,${.25 + hash(x, 2, 3) * .65})`;
                c.fillRect(x, 0, 1, 1);
            }
            const geo = new THREE.RingGeometry(1.35, 2.35, 96), pos = geo.attributes.position, uv = geo.attributes.uv;
            for (let i = 0; i < pos.count; i++) uv.setXY(i, Math.hypot(pos.getX(i), pos.getY(i)) - 1.35, .5);
            const ring = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bands), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
            ring.rotation.x = Math.PI / 2 - .12;
            tilt.add(ring);
        }
        const satellites = moons.map(([moonSize, distance, color], i) => {
            const moon = ball(color ? rock(["#222222", color, "#ffffff"]) : photo("moon.jpg"));
            moon.scale.setScalar(moonSize);
            group.add(moon);
            return { moon, distance, speed: 1.3 / Math.pow(distance, 1.3), phase: i * 2.1 };
        });
        const path = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: "#9fc4ff", transparent: true, opacity: .16 }));
        scene.add(path);
        // inner planets go round faster: Mercury about 25 s, Neptune about 4 minutes
        return { group, planet, path, orbit, size, satellites, speed: Math.PI * 2 / (25 * Math.pow(orbit / .16, 1.27)), phase: index * 2.4 };
    });

    let rx = 1, ry = 1, unit = 1;
    const spot = (orbit, angle) => [Math.cos(angle) * orbit * rx, Math.sin(angle) * orbit * ry, -Math.sin(angle) * orbit * rx * .8];
    function resize() {
        const w = innerWidth, h = innerHeight;
        renderer.setSize(w, h);
        Object.assign(camera, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 });
        camera.updateProjectionMatrix();
        // centre the system on the chat area, not under the chat list
        const side = w > 768 ? Math.min(360, Math.max(250, w * .3)) : 0;
        camera.position.x = -side / 2;
        rx = (w - side) * .47;
        ry = Math.min(h * .44, rx * (h > w ? 1.9 : .62));
        unit = Math.max(.95, Math.min(w, h) / 450);
        sun.scale.setScalar(26 * unit);
        corona.scale.setScalar(120 * unit);
        for (const b of bodies) {
            b.group.scale.setScalar(b.size * unit);
            b.path.geometry.setFromPoints(Array.from({ length: 160 }, (_, i) => new THREE.Vector3(...spot(b.orbit, i / 160 * Math.PI * 2))));
        }
    }
    function draw(seconds) {
        sun.rotation.y = seconds * .04;
        for (const b of bodies) {
            b.group.position.set(...spot(b.orbit, b.phase + seconds * b.speed));
            b.planet.rotation.y = seconds * .5;
            for (const m of b.satellites) {
                const a = m.phase + seconds * m.speed;
                m.moon.position.set(Math.cos(a) * m.distance, Math.sin(a) * m.distance * .42, Math.sin(a) * m.distance * .9);
            }
        }
        renderer.render(scene, camera);
    }

    const phone = matchMedia("(pointer: coarse)");
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, last = 0, clock = 0;
    function loop(now) {
        frame = requestAnimationFrame(loop);
        if (document.body.classList.contains("planet-on")) return;
        // on phones the planets rest while a chat is open, to keep it responsive
        if (phone.matches && document.getElementById("input-area").classList.contains("input-visible")) return;
        if (now - last < (phone.matches ? 66 : 33)) return; // 30 frames a second saves battery
        if (!still.matches) clock += Math.min(now - last, 100) / 1000;
        last = now;
        draw(clock);
    }
    addEventListener("resize", resize);
    resize(); draw(0);
    frame = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(frame); removeEventListener("resize", resize); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); };
}
