// Keeps the app inside the visible screen, and updates it automatically.
export const VERSION = "5.11.0"; // keep the same as version.json
const root = document.documentElement.style;

// iPhones scroll and resize the page behind our back: follow the area you can really see
function fitScreen() {
    const view = window.visualViewport;
    // only the phone's own keyboard shrinks the screen; otherwise use all of it
    const covered = view && innerHeight - view.height > 150;
    root.setProperty("--vvh", covered ? `${Math.round(view.height)}px` : "100dvh");
    root.setProperty("--vvt", covered ? `${Math.round(view.offsetTop)}px` : "0px");
    if (!covered && (scrollY || document.body.scrollTop)) { scrollTo(0, 0); document.body.scrollTop = 0; }
}
["resize", "scroll"].forEach(t => window.visualViewport?.addEventListener(t, fitScreen));
["resize", "orientationchange", "pageshow", "focusin", "focusout"].forEach(t => addEventListener(t, () => setTimeout(fitScreen, 50)));
fitScreen();

// Auto update: a tiny version check; files are fetched again only when there is a new version
const files = ["./", "index.html", "style.css", "tw.css", "ui.js", "orbit.js", "planet.js", "settings.js", "extras.js", "icons.js", "crypto.js", "solar.js", "stability.js", "loading.js"];
let pending = null;
async function check() {
    try {
        const { v } = await (await fetch(`version.json?t=${Date.now()}`, { cache: "no-store" })).json();
        if (v && v !== VERSION && sessionStorage.getItem("updated") !== v) pending = v;
        install();
    } catch {} // offline: try again later
}
async function install() {
    const busy = document.getElementById("message-input")?.value || document.querySelector(".mic-btn.recording, .font-studio, #modal:not(.hidden)")
        || document.activeElement?.matches("input, textarea");
    if (!pending || busy) return; // never interrupt someone who is typing or recording
    const v = pending;
    pending = null;
    sessionStorage.setItem("updated", v); // at most one reload per version
    await Promise.allSettled(files.map(f => fetch(f, { cache: "reload" })));
    location.reload();
}
setInterval(check, 5 * 60 * 1000);
setInterval(install, 20 * 1000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") check(); });
setTimeout(check, 4000);
