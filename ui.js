import { icon } from "./icons.js";
// WhatsApp-style messages, the in-app keyboard and the font studio. No Firebase code here.
const $ = id => document.getElementById(id);
const make = (tag, cls, text) => { const n = document.createElement(tag); n.className = cls; if (text !== undefined) n.textContent = text; if (tag === "button") n.type = "button"; return n; };
const root = document.documentElement.style;

/* ---------- messages: tails, names, dates, clock time, big emoji ---------- */
const box = $("messages-container");
const colors = ["#53bdeb", "#ff8a65", "#d291ff", "#ffd166", "#7ee081", "#ff7eb6", "#6ee7d8", "#a5b4fc"];
const dayName = d => {
    const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
    return days === 0 ? "Today" : days === 1 ? "Yesterday" : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};
const observer = new MutationObserver(decorate);
const watch = () => observer.observe(box, { childList: true, subtree: true });
function decorate() {
    observer.disconnect();
    box.querySelectorAll(".date-chip").forEach(n => n.remove());
    const joined = new Set();
    let last = null, day = "";
    for (const node of [...box.children]) {
        if (node.classList.contains("system-note")) {
            last = null;
            if (node.textContent.endsWith("joined with the group link")) { // older duplicates
                node.hidden = joined.has(node.textContent);
                joined.add(node.textContent);
            }
            continue;
        }
        if (!node.classList.contains("msg-bubble")) continue;
        const date = new Date(Number(node.dataset.ts) || Date.now());
        const label = dayName(date);
        if (label !== day) { box.insertBefore(make("div", "date-chip", label), node); day = label; last = null; }
        const sender = node.dataset.sender || "";
        node.classList.toggle("first", sender !== last);
        last = sender;
        const name = node.querySelector(".sender-name");
        if (name) name.style.color = colors[[...sender].reduce((a, c) => a + c.codePointAt(0), 0) % colors.length];
        const time = node.querySelector(".msg-time");
        const clock = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        const prefix = time.textContent.includes("Not encrypted") ? "Not encrypted · " : "";
        if (time.firstChild?.nodeType === 3 && time.firstChild.textContent !== prefix + clock + " ") time.firstChild.textContent = prefix + clock + " ";
        const text = node.querySelector(".message-text");
        node.classList.toggle("big-emoji", !!text && !text.querySelector(".quote") && /^(\p{Extended_Pictographic}|\uFE0F|\u200D|\s){1,12}$/u.test(text.textContent.trim()));
    }
    watch();
}
watch();

/* ---------- reactions ---------- */
const react = (bubble, emoji) => bubble.dispatchEvent(new CustomEvent("react", { bubbles: true, detail: { id: bubble.dataset.msg, emoji } }));
export function paintReactions(bubble, reactions, me) {
    bubble.querySelector(".reactions")?.remove();
    const counts = new Map();
    for (const emoji of Object.values(reactions || {}))
        if (typeof emoji === "string" && emoji.length <= 4) counts.set(emoji, (counts.get(emoji) || 0) + 1);
    if (!counts.size) return;
    const bar = make("div", "reactions");
    bar.append(...[...counts].map(([emoji, n]) => {
        const chip = make("button", reactions[me] === emoji ? "mine" : "", n > 1 ? `${emoji} ${n}` : emoji);
        chip.onclick = e => { e.stopPropagation(); react(bubble, emoji); };
        return chip;
    }));
    bubble.append(bar);
}

/* ---------- message menu: long press, right click, or the arrow on a computer ---------- */
const menu = make("div", "msg-menu hidden");
document.body.append(menu);
const closeMenu = () => menu.classList.add("hidden");
function openMenu(bubble, x, y) {
    const item = (name, label, run) => { const b = make("button", ""); b.innerHTML = `${icon(name)} ${label}`; b.onclick = e => { e.stopPropagation(); closeMenu(); run(); }; return b; };
    const items = [item("reply", "Reply", () => bubble.querySelector(".reply-btn").click())];
    const text = bubble.querySelector(".message-text");
    if (text && !text.querySelector("audio, img, a")) items.push(item("copy", "Copy", () => {
        const copy = text.cloneNode(true);
        copy.querySelector(".quote")?.remove();
        navigator.clipboard.writeText(copy.textContent.trim()).catch(() => {});
    }));
    const remove = bubble.querySelector(".delete-msg-btn");
    if (remove) items.push(item("trash-can", "Delete", () => remove.click()));
    const picker = make("div", "react-row");
    picker.append(...["👍", "❤️", "😂", "😮", "😢", "🙏"].map(emoji => {
        const b = make("button", "", emoji);
        b.onclick = e => { e.stopPropagation(); closeMenu(); react(bubble, emoji); };
        return b;
    }));
    menu.replaceChildren(picker, ...items);
    menu.classList.remove("hidden");
    menu.style.left = `${Math.max(8, Math.min(x, innerWidth - menu.offsetWidth - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(y, innerHeight - menu.offsetHeight - 8))}px`;
}
let press = null, pressedAt = 0;
const cancel = () => clearTimeout(press);
box.addEventListener("touchstart", e => {
    const bubble = e.target.closest(".msg-bubble");
    if (!bubble || e.target.closest("audio")) return;
    const { clientX, clientY } = e.touches[0];
    press = setTimeout(() => { pressedAt = Date.now(); navigator.vibrate?.(30); openMenu(bubble, clientX, clientY); }, 450);
}, { passive: true });
["touchend", "touchmove", "touchcancel"].forEach(t => box.addEventListener(t, cancel, { passive: true }));
box.addEventListener("contextmenu", e => {
    const bubble = e.target.closest(".msg-bubble");
    if (bubble) { e.preventDefault(); cancel(); openMenu(bubble, e.clientX, e.clientY); }
});
box.addEventListener("mouseover", e => {
    const bubble = e.target.closest(".msg-bubble");
    if (!bubble || bubble.querySelector(".more-btn") || !matchMedia("(hover: hover)").matches) return;
    const more = make("button", "more-btn");
    more.innerHTML = icon("chevron-down");
    more.onclick = ev => { ev.stopPropagation(); openMenu(bubble, ev.clientX, ev.clientY); };
    bubble.append(more);
});
document.addEventListener("click", e => { if (!menu.contains(e.target) && Date.now() - pressedAt > 600) closeMenu(); });
box.addEventListener("scroll", closeMenu);

/* ---------- in-app cyberpunk keyboard (touch screens) ---------- */
const touch = matchMedia("(pointer: coarse)").matches;
const own = () => localStorage.getItem("keyboard") !== "system";
const buzz = () => { if (localStorage.getItem("vibrate") !== "off") navigator.vibrate?.(8); };
let target = null, shift = false, symbols = false, system = false, repeat = null;
const kb = make("div", "cyber-kb hidden");
document.body.append(kb);
const typable = n => n?.matches?.("textarea, input:not([type]), input[type=text], input[type=search]");
const letters = ["qwertyuiop", "asdfghjkl", "⇧zxcvbnm⌫"], signs = ["1234567890", "@#$_&-+()/", "*\"':;!?=%⌫"];
const emojis = [..."😀😃😄😁😆😅😂🤣🥲😊😇🙂🙃😉😌😍🥰😘😗😙😚😋😛😝😜🤪🤨🧐🤓😎🥳😏😒😞😔😟😕🙁😣😖😫😩🥺😢😭😤😠😡🤬🤯😳🥵🥶😱😨😰😥😓🤗🤔🤭🤫🤥😶😐😑😬🙄😯😴🤤😪🤐🥴🤢🤮🤧😷🤒🤕🤑🤠😈👿👹💀👻👽🤖💩👍👎👌✌🤞🤟🤘🤙👈👉👆👇✋🤚🖐🖖👋💪🙏👏🙌👐🤝✍💅👀🧠💋❤🧡💛💚💙💜🖤🤍💔💕💞💓💗💖💘💝💯💢💥💫💦🔥✨⭐🌟🎉🎊🎂🎁🏆⚽🏀🎮🎧🎵🎶📱💻📷💡💰💸🚗✈🚀🏠🌍🌞🌙⛅🌧⚡❄🌈🌹🌸🌴🍀🍎🍌🍉🍓🥑🍔🍟🍕🌭🍿🍩🍪🍫🍺🍻🥂☕🍵"];
let emojiPage = false;
const faces = { "⇧": "arrow-up", "⌫": "delete-left", "⏎": "turn-down", "▼": "chevron-down", "globe": "globe", emoji: "face-smile", abc2: "keyboard" };
function key(k, label = k) {
    const b = make("button", "kb-key");
    if (faces[k]) b.innerHTML = icon(faces[k]); else b.textContent = label;
    b.dataset.k = k;
    return b;
}
function row(keys) { const r = make("div", "kb-row"); r.append(...keys); return r; }
function draw() {
    if (emojiPage) {
        const grid = make("div", "emoji-grid");
        grid.append(...emojis.map(x => key(x)));
        const bottom = [key("abc2"), key("space"), key("⌫"), key("▼")];
        bottom[1].classList.add("wide");
        return kb.replaceChildren(grid, row(bottom));
    }
    const rows = (symbols ? signs : letters).map(r => [...r]);
    rows.push([symbols ? "abc" : "123", "emoji", "globe", "space", ".", "⏎", "▼"]);
    kb.replaceChildren(...rows.map(keys => row(keys.map(k => {
        const b = key(k, k.length === 1 && shift ? k.toUpperCase() : k);
        if (k === "space") b.classList.add("wide");
        if (k === "⇧" && shift) b.classList.add("on");
        return b;
    }))));
}
// The keyboard sits in the page flow under the message bar, so taps line up with the keys
function place() {
    const app = $("app-screen");
    const home = app.classList.contains("hidden") || document.querySelector(".font-studio") || !$("modal").classList.contains("hidden") ? document.body : app;
    if (kb.parentNode !== home) home.append(kb);
}
function fit() {
    const open = !kb.classList.contains("hidden");
    root.setProperty("--kb", open && kb.parentNode === document.body ? `${kb.offsetHeight}px` : "0px");
    document.body.classList.toggle("kb-open", open);
    scrollTo(0, 0);
    if (open) box.scrollTop = box.scrollHeight;
}
function show(input, emoji = false) {
    target = input;
    emojiPage = emoji;
    shift = input.id === "code-input" || !input.value;
    place();
    kb.classList.remove("hidden");
    draw(); fit();
    [50, 300, 700].forEach(ms => setTimeout(() => scrollTo(0, 0), ms));
}
function hide() { kb.classList.add("hidden"); fit(); }
$("emoji-btn").addEventListener("pointerdown", e => e.preventDefault());
$("emoji-btn").onclick = e => {
    e.stopPropagation();
    if (!kb.classList.contains("hidden") && emojiPage) { emojiPage = false; return touch ? (draw(), fit()) : hide(); }
    const input = $("message-input");
    if (touch) { system = false; input.inputMode = "none"; input.focus(); }
    show(input, true);
};
function insert(text) {
    const max = target.maxLength > 0 ? target.maxLength : Infinity;
    if (target.value.length + text.length > max) return;
    target.setRangeText(text, target.selectionStart, target.selectionEnd, "end");
    target.dispatchEvent(new Event("input", { bubbles: true }));
}
function erase() {
    let { selectionStart: a, selectionEnd: b } = target;
    if (a === b) { const before = [...target.value.slice(0, a)].pop() || ""; a -= before.length; }
    target.setRangeText("", a, b, "end");
    target.dispatchEvent(new Event("input", { bubbles: true }));
}
function press_(k) {
    if (!target) return;
    if (k === "⇧") shift = !shift;
    else if (k === "123" || k === "abc") symbols = !symbols;
    else if (k === "emoji" || k === "abc2") { emojiPage = k === "emoji"; if (!touch && !emojiPage) return hide(); }
    else if (k === "▼") { hide(); return target.blur(); }
    else if (k === "globe") { // hand over to the phone's own keyboard
        system = true; const t = target; hide(); t.blur(); t.inputMode = "text"; return t.focus();
    } else if (k === "⌫") return erase();
    else if (k === "⏎") {
        if (target.tagName === "TEXTAREA") return insert("\n");
        return target.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    } else {
        insert(k === "space" ? " " : shift && k.length === 1 ? k.toUpperCase() : k);
        if (shift && target.id !== "code-input") { shift = false; relabel(); }
        return;
    }
    if (k === "⇧") return relabel();
    draw(); fit();
}
function relabel() {
    for (const b of kb.querySelectorAll(".kb-key")) {
        const k = b.dataset.k;
        if (k.length === 1 && /[a-z]/.test(k)) b.textContent = shift ? k.toUpperCase() : k;
        if (k === "⇧") b.classList.toggle("on", shift);
    }
}
// Keys act on release, like a phone keyboard: slide to correct a slip, and a second thumb
// landing first types the first letter, so fast typing loses nothing
const pop = make("div", "kb-pop hidden");
document.body.append(pop);
let down = null;
const letterKey = el => el && !el.closest(".emoji-grid") && el.dataset.k.length === 1 && !"⇧⌫⏎▼".includes(el.dataset.k);
function highlight(el) {
    down?.el.classList.remove("down");
    el?.classList.add("down");
    pop.classList.toggle("hidden", !letterKey(el));
    if (!letterKey(el)) return;
    const r = el.getBoundingClientRect();
    pop.textContent = el.textContent;
    pop.style.left = `${r.left + r.width / 2}px`;
    pop.style.top = `${r.top - 6}px`;
}
function release() {
    clearTimeout(repeat);
    highlight(null);
    down = null;
}
function commit() {
    const tap = down;
    release();
    if (tap && !tap.repeated) press_(tap.el.dataset.k);
}
kb.addEventListener("pointerdown", e => {
    e.stopPropagation();
    const emoji = !!e.target.closest(".emoji-grid");
    if (!emoji) e.preventDefault();
    const el = e.target.closest(".kb-key");
    if (!el) return;
    if (down) commit();
    highlight(el);
    down = { el, id: e.pointerId, x: e.clientX, y: e.clientY, emoji, repeated: false };
    buzz();
    if (el.dataset.k === "⌫") repeat = setTimeout(function again() { if (!down) return; down.repeated = true; erase(); repeat = setTimeout(again, 70); }, 400);
});
kb.addEventListener("pointermove", e => {
    if (!down || down.id !== e.pointerId || down.emoji || down.el.dataset.k === "⌫") return;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest(".cyber-kb .kb-key");
    if (!el || el === down.el) return;
    highlight(el);
    down.el = el;
});
kb.addEventListener("pointerup", e => {
    e.preventDefault();
    if (!down || down.id !== e.pointerId) return;
    if (down.emoji && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 16) return release(); // was scrolling
    commit();
});
kb.addEventListener("pointercancel", release);
kb.addEventListener("mousedown", e => e.preventDefault()); // keep the cursor in the text box
kb.addEventListener("click", e => e.stopPropagation());
if (touch) {
    const prepare = e => { if (typable(e.target)) e.target.inputMode = !system && own() ? "none" : "text"; };
    document.addEventListener("pointerdown", prepare, true);
    document.addEventListener("touchstart", prepare, { capture: true, passive: true });
    document.addEventListener("focusin", e => { if (typable(e.target) && !system && own()) { e.target.inputMode = "none"; show(e.target); } });
    document.addEventListener("focusout", () => setTimeout(() => {
        if (!typable(document.activeElement)) { hide(); system = false; }
    }, 80));
    // Open the keyboard first and focus afterwards, without letting the phone scroll the page.
    // Otherwise iPhones draw the cursor where the box used to be.
    const field = $("message-input");
    field.addEventListener("touchstart", e => { if (!system && own() && document.activeElement !== field) e.preventDefault(); }, { passive: false });
    field.addEventListener("touchend", e => {
        if (system || !own() || document.activeElement === field) return;
        e.preventDefault();
        field.inputMode = "none";
        show(field);
        requestAnimationFrame(() => {
            field.focus({ preventScroll: true });
            field.setSelectionRange(field.value.length, field.value.length);
        });
    });
    // Tapping send must not close the keyboard
    // iPhones ignore preventDefault on pointerdown: cancel the touch itself and click on release,
    // so the keyboard stays open and the button does not move from under the finger
    ["send-btn", "emoji-btn", "mic-btn", "attach-btn", "rocket-btn"].forEach(id => {
        const button = $(id);
        let start = null;
        button.addEventListener("touchstart", e => { e.preventDefault(); start = e.touches[0]; }, { passive: false });
        button.addEventListener("touchend", e => {
            e.preventDefault();
            const end = e.changedTouches[0];
            if (start && Math.hypot(end.clientX - start.clientX, end.clientY - start.clientY) < 30) button.click();
            start = null;
        });
        button.addEventListener("mousedown", e => e.preventDefault());
    });
    document.querySelectorAll("textarea, input[type=text], input[type=search], input:not([type])").forEach(n => (n.inputMode = "none"));
}

/* ---------- font studio ---------- */
const fonts = ("Inter,Roboto,Open Sans,Lato,Montserrat,Poppins,Nunito,Raleway,Ubuntu,Oswald,Source Sans 3,Noto Sans,PT Sans,Merriweather,Playfair Display,Rubik,Work Sans,Quicksand,Mulish,Karla,"
    + "Fira Sans,Barlow,Inconsolata,Heebo,Manrope,DM Sans,Josefin Sans,Cabin,Bitter,Libre Baskerville,Arimo,Hind,Dosis,Oxygen,Titillium Web,Exo 2,Comfortaa,Varela Round,Kanit,Teko,"
    + "Orbitron,Rajdhani,Audiowide,Share Tech Mono,Press Start 2P,VT323,Michroma,Syncopate,Chakra Petch,Electrolize,Aldrich,Oxanium,Quantico,Jura,Saira,Space Grotesk,Space Mono,JetBrains Mono,Fira Code,IBM Plex Mono,"
    + "Courier Prime,Special Elite,Anton,Bebas Neue,Righteous,Lobster,Pacifico,Dancing Script,Caveat,Satisfy,Great Vibes,Sacramento,Kalam,Patrick Hand,Indie Flower,Shadows Into Light,Permanent Marker,Amatic SC,Gloria Hallelujah,Architects Daughter,"
    + "Fredoka,Baloo 2,Bangers,Luckiest Guy,Bungee,Monoton,Creepster,Nosifer,Black Ops One,Russo One,Cinzel,Cormorant Garamond,EB Garamond,Lora,Crimson Text,Zilla Slab,Arvo,Domine,Alfa Slab One,Abril Fatface,"
    + "Outfit,Sora,Lexend,Figtree,Urbanist,Plus Jakarta Sans").split(",");
const loaded = new Set();
function load(name) {
    if (loaded.has(name)) return;
    loaded.add(name);
    const link = make("link", "");
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?family=${name.replace(/ /g, "+")}&display=swap`;
    document.head.append(link);
}
let style = { font: "Inter", size: 15, weight: 400, space: 0 };
try { style = { ...style, ...JSON.parse(localStorage.getItem("fontStyle")) }; } catch {}
function apply() {
    load(style.font);
    root.setProperty("--app-font", `"${style.font}", system-ui, sans-serif`);
    root.setProperty("--msg-size", `${style.size}px`);
    root.setProperty("--msg-weight", style.weight);
    root.setProperty("--msg-space", `${style.space}px`);
    try { localStorage.setItem("fontStyle", JSON.stringify(style)); } catch {}
}
apply();
export function openFontStudio() {
    const panel = make("div", "font-studio");
    panel.innerHTML = `<div class="studio-card"><header><b>Fonts &amp; style (${fonts.length} fonts)</b><button type="button" data-close>${icon("xmark")}</button></header>
        <p class="preview">Mambo vipi? The quick brown fox 123</p>
        <div class="steppers"></div>
        <input type="search" placeholder="Search fonts" class="chat-search"><div class="font-list"></div><button type="button" data-reset>Reset to default</button></div>`;
    document.body.append(panel);
    const list = panel.querySelector(".font-list");
    const lazy = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) load(e.target.textContent); }), { root: list, rootMargin: "100px" });
    for (const name of fonts) {
        const b = make("button", name === style.font ? "on" : "", name);
        b.style.fontFamily = `"${name}", system-ui`;
        b.onclick = () => { style.font = name; apply(); list.querySelector(".on")?.classList.remove("on"); b.classList.add("on"); };
        list.append(b); lazy.observe(b);
    }
    const limits = { size: ["Size", 12, 24, 1], weight: ["Thickness", 300, 700, 100], space: ["Spacing", 0, 3, 0.5] };
    const rows = Object.entries(limits).map(([setting, [label, min, max, step]]) => {
        const row = make("div", "stepper"), less = make("button", "", "−"), more = make("button", "", "+"), value = make("input", "");
        value.type = "text"; value.inputMode = "decimal"; value.setAttribute("aria-label", label);
        const refresh = () => { value.value = style[setting]; less.disabled = style[setting] <= min; more.disabled = style[setting] >= max; };
        const set = n => {
            if (Number.isFinite(n)) style[setting] = Math.min(max, Math.max(min, Math.round(n / step) * step));
            apply(); refresh();
        };
        less.onclick = () => set(style[setting] - step);
        more.onclick = () => set(style[setting] + step);
        value.onchange = () => set(parseFloat(value.value));
        row.append(make("span", "", label), less, value, more);
        panel.querySelector(".steppers").append(row);
        return refresh;
    });
    rows.forEach(refresh => refresh());
    panel.querySelector("input[type=search]").oninput = e => list.querySelectorAll("button").forEach(b => (b.hidden = !b.textContent.toLowerCase().includes(e.target.value.toLowerCase())));
    panel.querySelector("[data-reset]").onclick = () => { style = { font: "Inter", size: 15, weight: 400, space: 0 }; apply(); rows.forEach(refresh => refresh()); };
    const close = () => { lazy.disconnect(); panel.remove(); hide(); };
    panel.querySelector("[data-close]").onclick = close;
    panel.onclick = e => { e.stopPropagation(); if (e.target === panel) close(); };
}

/* ---------- living sky: twinkling stars and a passing comet ---------- */
const sky = make("div", "sky");
sky.setAttribute("aria-hidden", "true");
for (let i = 0; i < 70; i++) {
    const star = make("i", "star");
    const size = 1 + Math.random() * 2.5;
    star.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;width:${size}px;height:${size}px;animation-duration:${1.5 + Math.random() * 3}s;animation-delay:-${Math.random() * 4}s`;
    sky.append(star);
}
const comet = make("i", "comet");
comet.addEventListener("animationiteration", () => (comet.style.top = `${8 + Math.random() * 50}%`)); // new path each pass
sky.append(comet);
document.body.append(sky);

/* ---------- solar system background (loaded after the chat, can be switched off) ---------- */
let stopSolar = null, starting = false;
export const solarOn = () => localStorage.getItem("solar") !== "off";
async function syncSolar() {
    if (solarOn() && !stopSolar && !starting) {
        starting = true;
        try {
            const { startSolarSystem } = await import("./solar.js");
            if (solarOn()) stopSolar = startSolarSystem();
        } catch (e) { console.warn("Solar system unavailable:", e); }
        starting = false;
    } else if (!solarOn() && stopSolar) { stopSolar(); stopSolar = null; }
}
export function toggleSolar() { localStorage.setItem("solar", solarOn() ? "off" : "on"); syncSolar(); }
setTimeout(syncSolar, 1200);

window.visualViewport?.addEventListener("scroll", () => { if (document.body.classList.contains("kb-open")) scrollTo(0, 0); });
