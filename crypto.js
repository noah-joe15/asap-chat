// End-to-end encryption (Web Crypto). Each device has an ECDH P-256 key pair; the private key
// cannot be exported and never leaves the browser. Every message gets its own AES-GCM key,
// which is then locked separately for each member of the chat.
const curve = { name: "ECDH", namedCurve: "P-256" };
const b64 = buf => { let s = ""; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b); return btoa(s); };
// a plain loop: many times faster than Uint8Array.from on photo-sized data
const unb64 = s => { const text = atob(s), out = new Uint8Array(text.length); for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i); return out; };

// Safari can leave the database waiting forever, so give up after a few seconds and retry once
function store(mode, run) {
    const attempt = () => Promise.race([openStore(mode, run), new Promise((_, reject) => setTimeout(() => reject(new Error("Device storage is not responding. Close the app and open it again.")), 5000))]);
    return attempt().catch(attempt);
}

function openStore(mode, run) {
    return new Promise((resolve, reject) => {
        const open = indexedDB.open("secret-lobby", 1);
        open.onupgradeneeded = () => open.result.createObjectStore("keys");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
            const tx = open.result.transaction("keys", mode);
            const request = run(tx.objectStore("keys"));
            tx.oncomplete = () => { resolve(request.result); open.result.close(); };
            tx.onerror = () => reject(tx.error);
        };
    });
}

const load = uid => store("readonly", s => s.get(uid));
export const localKeys = uid => load(uid).catch(() => null);
const save = (uid, keys) => store("readwrite", s => s.put(keys, uid));

async function makePair(extractable) {
    const pair = await crypto.subtle.generateKey(curve, extractable, ["deriveKey"]);
    return { pair, publicKey: JSON.stringify(await crypto.subtle.exportKey("jwk", pair.publicKey)) };
}

async function codeKey(code, salt) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(code), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 310000 }, base,
        { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

const importPrivate = jwk => crypto.subtle.importKey("jwk", jwk, curve, false, ["deriveKey"]);

// Gives every device of one account the same key pair. The private key is backed up only in
// encrypted form, locked with the login code. Keys this device used before are kept for old messages.
export async function syncKeys(uid, code, backup) {
    let keys = await load(uid);
    const older = () => keys ? [keys.privateKey, ...(keys.old || [])] : [];
    let newBackup = null;
    if (backup && code && keys?.publicKey !== backup.publicKey) {
        const jwk = JSON.parse(new TextDecoder().decode(await unseal(await codeKey(code, unb64(backup.salt)), backup)));
        keys = { privateKey: await importPrivate(jwk), publicKey: backup.publicKey, old: older() };
        await save(uid, keys);
    } else if (!backup && code) {
        const { pair, publicKey } = await makePair(true);
        const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
        const salt = crypto.getRandomValues(new Uint8Array(16));
        newBackup = { publicKey, salt: b64(salt), ...(await seal(await codeKey(code, salt), new TextEncoder().encode(JSON.stringify(jwk)))) };
        keys = { privateKey: await importPrivate(jwk), publicKey, old: older() };
        await save(uid, keys);
    } else if (!keys) {
        const { pair, publicKey } = await makePair(false);
        keys = { privateKey: pair.privateKey, publicKey };
        await save(uid, keys);
    }
    return { keys, newBackup };
}

// working out the shared key is slow, so each one is done once
const shared = new WeakMap();
function sharedKey(privateKey, publicJwk) {
    if (!shared.has(privateKey)) shared.set(privateKey, new Map());
    const known = shared.get(privateKey);
    if (!known.has(publicJwk)) known.set(publicJwk, deriveShared(privateKey, publicJwk));
    return known.get(publicJwk);
}

async function deriveShared(privateKey, publicJwk) {
    const publicKey = await crypto.subtle.importKey("jwk", JSON.parse(publicJwk), curve, false, []);
    return crypto.subtle.deriveKey({ name: "ECDH", public: publicKey }, privateKey,
        { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

async function seal(key, bytes) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    return { iv: b64(iv), data: b64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, bytes)) };
}

const unseal = (key, box) => crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(box.iv) }, key, unb64(box.data));

// recipients: { uid: publicKey }, including the sender
export async function encrypt(mine, recipients, text) {
    const raw = crypto.getRandomValues(new Uint8Array(32));
    const messageKey = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt"]);
    const keys = {};
    for (const [uid, publicKey] of Object.entries(recipients))
        keys[uid] = await seal(await sharedKey(mine.privateKey, publicKey), raw);
    return { ...(await seal(messageKey, new TextEncoder().encode(text))), keys, from: mine.publicKey };
}

export async function decrypt(mine, uid, message) {
    let failure;
    for (const privateKey of [mine.privateKey, ...(mine.old || [])]) {
        try {
            const raw = await unseal(await sharedKey(privateKey, message.from), message.keys[uid]);
            const messageKey = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
            return new TextDecoder().decode(await unseal(messageKey, message));
        } catch (e) { failure = e; }
    }
    throw failure;
}
