// End-to-end encryption (Web Crypto). Each device has an ECDH P-256 key pair; the private key
// cannot be exported and never leaves the browser. Every message gets its own AES-GCM key,
// which is then locked separately for each member of the chat.
const curve = { name: "ECDH", namedCurve: "P-256" };
const b64 = buf => { let s = ""; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

function store(mode, run) {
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

export async function loadKeys(uid) {
    let keys = await store("readonly", s => s.get(uid));
    if (!keys) {
        const pair = await crypto.subtle.generateKey(curve, false, ["deriveKey"]);
        keys = { privateKey: pair.privateKey, publicKey: JSON.stringify(await crypto.subtle.exportKey("jwk", pair.publicKey)) };
        await store("readwrite", s => s.put(keys, uid));
    }
    return keys;
}

async function sharedKey(privateKey, publicJwk) {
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
    const raw = await unseal(await sharedKey(mine.privateKey, message.from), message.keys[uid]);
    const messageKey = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
    return new TextDecoder().decode(await unseal(messageKey, message));
}
