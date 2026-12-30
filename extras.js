// Mentions, replies, member list and the auto-growing message box.
import { icon } from "./icons.js";
const MARK = "\u0001";
export const pack = (text, reply) => reply ? MARK + JSON.stringify({ t: text, r: reply }) : text;
export function unpack(plain) {
    if (!plain.startsWith(MARK)) return { t: plain };
    try { return JSON.parse(plain.slice(1)); } catch { return { t: plain }; }
}

const el = (tag, className, text) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
};

// Text is only ever inserted with textContent, never as HTML
export function showText(box, plain, names, myName, bubble) {
    const { t, r } = unpack(plain);
    box.replaceChildren();
    if (r) {
        const quote = el("div", "quote");
        quote.append(el("b", "", r.name), el("span", "", r.text));
        quote.onclick = () => {
            const original = document.querySelector(`[data-msg="${CSS.escape(String(r.id))}"]`);
            original?.scrollIntoView({ behavior: "smooth", block: "center" });
            original?.classList.add("flash");
            setTimeout(() => original?.classList.remove("flash"), 1200);
        };
        box.append(quote);
    }
    const escaped = [...names].sort((a, b) => b.length - a.length).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const parts = escaped.length ? String(t).split(new RegExp(`(@(?:${escaped.join("|")})(?![\\p{L}\\p{N}_]))`, "u")) : [String(t)];
    parts.forEach((part, i) => box.append(i % 2 ? el("span", "mention", part) : part));
    if (parts.some((part, i) => i % 2 && part === `@${myName}`)) bubble.classList.add("mentions-me");
}

export function setupComposer(input, send, members) {
    const list = el("div", "mention-list hidden");
    const preview = el("div", "reply-preview hidden");
    input.closest(".input-area").prepend(list, preview);
    let reply = null;

    const grow = () => {
        input.style.height = "auto";
        input.style.height = `${Math.min(input.scrollHeight + 2, 130)}px`;
    };
    function setReply(next) {
        reply = next;
        preview.classList.toggle("hidden", !next);
        if (!next) return preview.replaceChildren();
        const quote = el("div", "quote");
        quote.append(el("b", "", next.name), el("span", "", next.text));
        const close = el("button", "");
        close.innerHTML = icon("xmark");
        close.type = "button";
        close.onclick = () => setReply(null);
        preview.replaceChildren(quote, close);
        input.focus();
    }
    function suggest() {
        const match = input.value.slice(0, input.selectionStart).match(/(?:^|\s)@([^@\n]{0,24})$/);
        const names = match ? members().filter(n => n.toLowerCase().startsWith(match[1].toLowerCase())) : [];
        list.classList.toggle("hidden", !names.length);
        list.replaceChildren(...names.map(name => {
            const button = el("button", "", `@${name}`);
            button.type = "button";
            button.onclick = () => {
                const at = input.selectionStart, start = at - match[1].length - 1;
                input.setRangeText(`@${name} `, start, at, "end");
                list.classList.add("hidden");
                input.focus();
                grow();
            };
            return button;
        }));
    }
    input.addEventListener("input", () => { grow(); suggest(); });
    // On a computer Enter sends and Shift+Enter adds a line; on a phone Enter adds a line
    input.addEventListener("keydown", e => {
        if (e.key !== "Enter" || e.shiftKey || e.isComposing || matchMedia("(pointer: coarse)").matches) return;
        e.preventDefault();
        send.click();
    });

    return {
        grow,
        setReply,
        get reply() { return reply; },
        clear() { setReply(null); list.classList.add("hidden"); input.value = ""; grow(); }
    };
}
