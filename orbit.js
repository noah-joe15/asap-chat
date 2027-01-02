// Orbit messages (time capsules) and meteor messages. No Firebase code here.
import { icon } from "./icons.js";
const make = (tag, cls, text) => { const n = document.createElement(tag); n.className = cls; if (text !== undefined) n.textContent = text; return n; };

export function countdown(until) {
    const s = Math.max(0, Math.ceil((until - Date.now()) / 1000));
    const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
    return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : m ? `${m}m ${s % 60}s` : `${s}s`;
}
const openDate = ms => new Date(ms).toLocaleString([], { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

// A comet crosses the screen, then the message appears where it lands
export function meteor(bubble) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rock = make("div", "meteor");
    rock.setAttribute("aria-hidden", "true");
    document.body.append(rock);
    bubble.style.visibility = "hidden";
    setTimeout(() => {
        bubble.style.visibility = "";
        bubble.classList.add("landed");
        rock.remove();
        navigator.vibrate?.([40, 30, 90]);
        bubble.scrollIntoView({ block: "nearest" });
    }, 1300);
}

const locked = new Map(); // bubbles still in orbit: bubble -> { at, open, mine }
export function present(bubble, msg, isMe, reveal) {
    const waiting = msg.opensAt && msg.opensAt > Date.now();
    if (msg.opensAt) {
        bubble.classList.add("capsule");
        bubble.dataset.quote = "Orbit message";
    }
    if (waiting) {
        const note = make("div", "orbit-note");
        note.innerHTML = icon("rocket");
        note.append(make("span", ""));
        bubble.querySelector(".msg-time").before(note);
        locked.set(bubble, { at: msg.opensAt, mine: isMe, reveal });
        if (isMe) reveal(); // you may reread what you sent
        else {
            const secret = bubble.querySelector(".secret");
            if (secret) secret.textContent = "Locked until its date";
        }
        queueMicrotask(tick);
    } else if (msg.enc) reveal();
    const key = `meteor:${bubble.dataset.msg}`;
    const fresh = (msg.timestamp?.toMillis?.() || Date.now()) > Date.now() - 86400000;
    if (msg.effect === "meteor" && fresh && !localStorage.getItem(key)) {
        localStorage.setItem(key, "1");
        queueMicrotask(() => meteor(bubble));
    }
}

// The satellite that circles the chat while messages are in orbit
const satellite = make("button", "orbit-satellite hidden");
satellite.type = "button";
document.querySelector(".chat-main").append(satellite);
function tick() {
    let next = null;
    for (const [bubble, item] of locked) {
        if (!bubble.isConnected) { locked.delete(bubble); continue; }
        const note = bubble.querySelector(".orbit-note");
        if (item.at <= Date.now()) { // it has landed
            locked.delete(bubble);
            note?.remove();
            if (!item.mine) { item.reveal(); meteor(bubble); }
            continue;
        }
        const label = `${item.mine ? "In orbit, opens" : "Opens"} in ${countdown(item.at)} (${openDate(item.at)})`;
        // only write when it changes, so the message list is not redrawn for nothing
        if (note && note.querySelector("span").textContent !== label) note.querySelector("span").textContent = label;
        if (!next || item.at < next.item.at) next = { bubble, item };
    }
    satellite.classList.toggle("hidden", !next);
    if (!next) return;
    satellite.innerHTML = `${icon("rocket")}<b>${locked.size} in orbit</b><small>${countdown(next.item.at)}</small>`;
    satellite.onclick = () => next.bubble.scrollIntoView({ behavior: "smooth", block: "center" });
}
setInterval(tick, 1000);

// The choices behind the rocket button
export function specialMenu(content, send) {
    const local = ms => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    content.innerHTML = `<button type="button" class="setting" data-meteor>Send as a meteor now</button>
        <p class="text-white/70 text-sm">Or put it into orbit until:</p>
        <div class="orbit-presets"><button type="button" data-in="3600">1 hour</button><button type="button" data-in="86400">1 day</button><button type="button" data-in="604800">1 week</button></div>
        <input type="datetime-local" class="glass-input w-full p-3 rounded-xl" data-when>
        <p class="text-white/70 text-sm">It stays hidden on their screen until then.</p>`;
    const when = content.querySelector("[data-when]");
    when.min = local(Date.now() + 60000);
    when.value = local(Date.now() + 86400000);
    content.querySelectorAll("[data-in]").forEach(b => b.onclick = e => { e.stopPropagation(); when.value = local(Date.now() + b.dataset.in * 1000); });
    content.querySelector("[data-meteor]").onclick = e => { e.stopPropagation(); send({ effect: "meteor" }); };
    return () => {
        const at = new Date(when.value).getTime();
        if (!(at > Date.now())) return alert("Choose a date and time in the future.");
        send({ opensAt: at });
    };
}
