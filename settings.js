// The settings page: everything a person can configure, in one place.
import { icon } from "./icons.js";
import { openFontStudio, solarOn, toggleSolar } from "./ui.js";
const $ = id => document.getElementById(id);
const make = (tag, cls, text) => { const n = document.createElement(tag); n.className = cls; if (text !== undefined) n.textContent = text; if (tag === "button") n.type = "button"; return n; };
const off = key => localStorage.getItem(key) === "off";

export function openSettings(app) {
    const page = make("div", "settings-page");
    const header = make("header", "");
    const back = make("button", "icon-btn");
    back.innerHTML = icon("arrow-left");
    const close = () => { page.remove(); removeEventListener("keydown", onKey, true); };
    const onKey = e => { if (e.key === "Escape" && !document.querySelector(".font-studio, #modal:not(.hidden)")) { e.stopImmediatePropagation(); close(); } };
    addEventListener("keydown", onKey, true);
    back.onclick = close;
    header.append(back, make("h2", "", "Settings"));
    const body = make("div", "settings-body");
    page.append(header, body);
    page.onclick = e => e.stopPropagation();

    const section = title => { body.append(make("h3", "", title)); };
    const button = (label, run) => { const b = make("button", "setting", label); b.onclick = run; body.append(b); return b; };
    const toggle = (label, isOn, flip) => {
        const b = button("", async () => { await flip(); paint(); });
        const state = make("b", "");
        b.append(make("span", "", label), state);
        const paint = () => { state.textContent = isOn() ? "On" : "Off"; b.setAttribute("aria-pressed", isOn()); };
        paint();
    };
    const store = key => () => localStorage.setItem(key, off(key) ? "on" : "off");

    section("Account");
    button("Change profile picture", () => $("profile-btn").click());
    button("My login code", () => { close(); app.showCode(); });

    section("Appearance");
    const colour = make("label", "setting");
    const picker = make("input", "");
    picker.type = "color";
    picker.value = $("theme-color-picker").value;
    picker.oninput = () => ["input", "change"].forEach(type => { $("theme-color-picker").value = picker.value; $("theme-color-picker").dispatchEvent(new Event(type)); });
    colour.append(make("span", "", "Theme colour"), picker);
    body.append(colour);
    button("Fonts and text size", openFontStudio);
    toggle("Solar system background", solarOn, toggleSolar);

    section("Keyboard and sound");
    toggle("Use the app keyboard (phones)", () => localStorage.getItem("keyboard") !== "system",
        () => localStorage.setItem("keyboard", localStorage.getItem("keyboard") === "system" ? "app" : "system"));
    toggle("Key vibration", () => !off("vibrate"), store("vibrate"));
    toggle("Message sound", () => !off("sound"), store("sound"));

    section("Privacy");
    toggle("Show when I am online and last seen", () => !off("showSeen"), () => { store("showSeen")(); app.presenceChanged(); });
    const blocked = make("div", "");
    body.append(blocked);
    app.blockedPeople().then(people => blocked.append(...people.map(person => {
        const b = make("button", "setting");
        b.append(make("span", "", `Blocked: ${person.name}`), make("b", "", "Unblock"));
        b.onclick = async () => { await app.unblock(person.id); b.remove(); };
        return b;
    }))).catch(console.warn);

    section("App");
    button("Refresh the app", () => location.reload());
    button("Log out", () => { close(); $("logout-btn").click(); });
    body.append(make("p", "version", `Hidden Lobby ${app.version}`));
    document.body.append(page);
}
