import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
    getAuth,
    GoogleAuthProvider,
    createUserWithEmailAndPassword,
    onAuthStateChanged,
    signInWithEmailAndPassword,
    signInWithPopup,
    signOut,
    sendPasswordResetEmail,
    updateProfile
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import {
    getDatabase,
    get,
    limitToLast,
    onDisconnect,
    off,
    onChildAdded,
    onChildRemoved,
    onValue,
    push,
    query,
    ref,
    remove,
    serverTimestamp,
    set,
    update
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-database.js";
import {
    getDownloadURL,
    getStorage,
    ref as storageRef,
    uploadBytes
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-storage.js";
import {
    getMessaging,
    getToken,
    isSupported
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-messaging.js";

const firebaseConfig = {
    apiKey: "AIzaSyABNZQgmI3ipEpMuwxsXWoyTGyMHnmnxMs",
    authDomain: "mychatapp-int.firebaseapp.com",
    databaseURL: "https://mychatapp-int-default-rtdb.firebaseio.com",
    projectId: "mychatapp-int",
    storageBucket: "mychatapp-int.firebasestorage.app",
    messagingSenderId: "36628387977",
    appId: "1:36628387977:web:46ccf92b260193381f8e58"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });
const database = getDatabase(app);
const storage = getStorage(app);
const messagingVapidKey = document.querySelector('meta[name="firebase-messaging-vapid-key"]')?.content.trim() || "";

const loginBtn = document.getElementById("login-btn");
const notificationBtn = document.getElementById("notification-btn");
const userInfo = document.getElementById("user-info");
const messageInput = document.getElementById("message-input");
const sendBtn = document.getElementById("send-btn");
const emojiBtn = document.getElementById("emoji-btn");
const emojiPicker = document.getElementById("emoji-picker");
const attachBtn = document.getElementById("attach-btn");
const fileInput = document.getElementById("file-input");
const chatBox = document.getElementById("chat-box");
const conversationList = document.getElementById("conversation-list");
const addContactOpen = document.getElementById("add-contact-open");
const addContactModal = document.getElementById("add-contact-modal");
const addContactForm = document.getElementById("add-contact-form");
const contactEmail = document.getElementById("contact-email");
const contactStatus = document.getElementById("contact-status");
const addContactSubmit = document.getElementById("add-contact-submit");
const chatTitle = document.getElementById("chat-title");
const chatStatus = document.getElementById("chat-status");
const chatAvatar = document.getElementById("chat-avatar");
const headerTag = document.getElementById("header-tag");
const backToChats = document.getElementById("back-to-chats");
const accountAvatar = document.getElementById("account-avatar");
const authModal = document.getElementById("auth-modal");
const authForm = document.getElementById("auth-form");
const authName = document.getElementById("auth-name");
const authNameLabel = document.getElementById("auth-name-label");
const authAvatarChooser = document.getElementById("auth-avatar-chooser");
const authAvatarPreview = document.getElementById("auth-avatar-preview");
const chooseAvatarBtn = document.getElementById("choose-avatar-btn");
const avatarModal = document.getElementById("avatar-modal");
const avatarGrid = document.getElementById("avatar-grid");
const avatarConfirm = document.getElementById("avatar-confirm");
const resetEmailConfirmation = document.getElementById("reset-email-confirmation");
const resetEmailAddress = document.getElementById("reset-email-address");
const authSocialOptions = document.getElementById("auth-social-options");
const authEmail = document.getElementById("auth-email");
const authPassword = document.getElementById("auth-password");
const authStatus = document.getElementById("auth-status");
const authSubmit = document.getElementById("auth-submit");
const authModeToggle = document.getElementById("auth-mode-toggle");
const googleLoginBtn = document.getElementById("google-login-btn");
const passwordResetBtn = document.getElementById("password-reset-btn");

let currentUser = null;
let selectedChat = { type: "community", chatId: null, name: "Linker Community" };
let activeCommunityListener = null;
let activePrivateListener = null;
let activePrivateRemovedListener = null;
let stopContactsListener = null;
let stopPresenceConnectionListener = null;
let activePresenceConnectionRef = null;
let messaging = null;
let activeMessagingToken = null;
let pushNotificationsEnabled = false;
const presenceListeners = new Map();
const presenceStates = new Map();
const backgroundChatListeners = new Map();
let backgroundListenerGeneration = 0;
let notificationAudioContext = null;
let messageNotificationRegistration = null;
let unreadCounts = {};
let lastReadAt = {};
let authMode = "signin";
let selectedAvatarId = "notionists:linker-neutral-01";
let pendingAvatarId = selectedAvatarId;
let activeAvatarCategory = "feminine";
const COMMON_EMOJIS = ["😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "😊", "🙂", "😉", "😍", "🥰", "😘", "😎", "🤔", "😭", "😢", "😡", "👍", "👎", "👏", "🙌", "🙏", "❤️", "💕", "🔥", "🎉", "✅", "👋", "🤝", "💯"];
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const AVATAR_STYLES = {
    feminine: {
        style: "avataaars",
        prefix: "linker-femme",
        top: ["bigHair", "bob", "bun", "curly", "curvy", "dreads", "dreads01", "dreads02", "frida", "fro", "froBand", "longButNotTooLong", "miaWallace", "straight01", "straight02", "straightAndStrand"],
        facialHairProbability: 0
    },
    masculine: {
        style: "avataaars",
        prefix: "linker-masc",
        top: ["dreads01", "dreads02", "frizzle", "shaggy", "shaggyMullet", "shavedSides", "shortCurly", "shortFlat", "shortRound", "shortWaved", "sides", "theCaesar", "theCaesarAndSidePart"],
        facialHair: ["beardLight", "beardMajestic", "beardMedium", "moustacheFancy", "moustacheMagnum"],
        facialHairProbability: 35
    },
    neutral: {
        style: "avataaars",
        prefix: "linker-neutral",
        top: ["bob", "bun", "curly", "dreads", "fro", "longButNotTooLong", "shaggy", "shortCurly", "shortFlat", "shortWaved", "straight01", "straight02"],
        facialHairProbability: 0
    }
};

const AVATAR_COLORS = {
    backgrounds: ["ffb3c7", "ffc98b", "a9e5d0", "9ecbff", "c9b5ff", "ffe08a", "ffad91", "8fe0e8", "d8e994", "f4a8e8"],
    hair: ["2c1b18", "724133", "a55728", "b58143", "d6b370", "c93305", "592454", "3eac2c"],
    skin: ["614335", "ae5d29", "d08b5b", "edb98a", "f8d25c", "fd9841", "ffdbb4"],
    clothes: ["25557c", "5199e4", "65c9ff", "ff488e", "ff5c5c", "a7ffc4", "ffdeb5", "8a79e6", "24a89b", "ef9b38"]
};

const AVATAR_LIBRARY = Object.entries(AVATAR_STYLES).flatMap(([category, config]) =>
    Array.from({ length: 48 }, (_, index) => ({
        id: `${config.style}:${config.prefix}-${String(index + 1).padStart(2, "0")}`,
        category,
        style: config.style,
        seed: `${config.prefix}-${String(index + 1).padStart(2, "0")}`,
        label: `${category[0].toUpperCase()}${category.slice(1)} avatar ${index + 1}`
    }))
);

function avatarForId(id) {
    const savedAvatar = AVATAR_LIBRARY.find(avatar => avatar.id === id);
    if (savedAvatar) return savedAvatar;

    const oldCategory = id?.includes("linker-femme")
        ? "feminine"
        : id?.includes("linker-masc")
            ? "masculine"
            : id?.includes("linker-neutral")
                ? "neutral"
                : null;
    const oldIndex = Number(id?.match(/-(\d+)$/)?.[1]);
    if (oldCategory && oldIndex) {
        return AVATAR_LIBRARY.find(avatar => avatar.category === oldCategory && avatar.seed.endsWith(`-${String(oldIndex).padStart(2, "0")}`));
    }
    return AVATAR_LIBRARY.find(avatar => avatar.id === "avataaars:linker-neutral-01");
}

function avatarUrl(id, size = 96) {
    const avatar = avatarForId(id);
    const index = Number(avatar.seed.match(/-(\d+)$/)?.[1] || 1) - 1;
    const paletteIndex = index % AVATAR_COLORS.backgrounds.length;
    const params = new URLSearchParams({
        seed: avatar.seed,
        size: String(size),
        top: AVATAR_STYLES[avatar.category].top.join(","),
        topProbability: "100",
        backgroundColor: AVATAR_COLORS.backgrounds[paletteIndex],
        hairColor: AVATAR_COLORS.hair[index % AVATAR_COLORS.hair.length],
        skinColor: AVATAR_COLORS.skin[index % AVATAR_COLORS.skin.length],
        clothesColor: AVATAR_COLORS.clothes[(index + (avatar.category === "masculine" ? 3 : avatar.category === "neutral" ? 6 : 0)) % AVATAR_COLORS.clothes.length],
        facialHairProbability: String(AVATAR_STYLES[avatar.category].facialHairProbability),
        ...(AVATAR_STYLES[avatar.category].facialHair ? { facialHair: AVATAR_STYLES[avatar.category].facialHair.join(",") } : {})
    });
    return `https://api.dicebear.com/9.x/${avatar.style}/svg?${params}`;
}

function createAvatarImage(id, className = "") {
    const image = document.createElement("img");
    image.src = avatarUrl(id);
    image.alt = "";
    image.loading = "lazy";
    image.addEventListener("error", () => {
        image.hidden = true;
        image.parentElement?.classList.add("avatar-unavailable");
    }, { once: true });
    if (className) image.className = className;
    return image;
}

function renderAccountAvatar(avatarId) {
    if (!accountAvatar) return;
    accountAvatar.replaceChildren(createAvatarImage(avatarId, "avatar-illustration"));
}

function showAvatarPreview(avatarId) {
    authAvatarPreview.replaceChildren(createAvatarImage(avatarId, "avatar-illustration"));
}

function chooseDefaultAvatar(uid = "") {
    const index = [...uid].reduce((total, character) => total + character.charCodeAt(0), 0) % AVATAR_LIBRARY.length;
    return AVATAR_LIBRARY[index].id;
}

function renderAvatarGrid(category) {
    activeAvatarCategory = category;
    avatarGrid.replaceChildren();
    AVATAR_LIBRARY.filter(avatar => avatar.category === category).forEach(avatar => {
        const option = document.createElement("button");
        option.type = "button";
        option.className = "avatar-option";
        option.setAttribute("role", "option");
        option.setAttribute("aria-label", avatar.label);
        option.setAttribute("aria-selected", String(avatar.id === pendingAvatarId));
        option.classList.toggle("selected", avatar.id === pendingAvatarId);
        option.append(createAvatarImage(avatar.id, "avatar-illustration"));
        option.addEventListener("click", () => {
            pendingAvatarId = avatar.id;
            renderAvatarGrid(activeAvatarCategory);
        });
        avatarGrid.append(option);
    });
    document.querySelectorAll("[data-avatar-category]").forEach(button => {
        const active = button.dataset.avatarCategory === category;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", String(active));
    });
}

function renderEmojiPicker() {
    emojiPicker.replaceChildren();
    COMMON_EMOJIS.forEach(emoji => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "emoji-option";
        button.textContent = emoji;
        button.setAttribute("aria-label", `Insert ${emoji}`);
        button.addEventListener("click", () => {
            const start = messageInput.selectionStart ?? messageInput.value.length;
            const end = messageInput.selectionEnd ?? start;
            messageInput.setRangeText(emoji, start, end, "end");
            messageInput.focus();
            emojiPicker.hidden = true;
            emojiBtn.setAttribute("aria-expanded", "false");
        });
        emojiPicker.append(button);
    });
}

function renderCommunityItem() {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "conversation-item";
    item.dataset.chatType = "community";
    item.addEventListener("click", openCommunityChat);

    const avatar = document.createElement("span");
    avatar.className = "conversation-avatar community-avatar";
    avatar.textContent = "L";

    const details = document.createElement("span");
    details.className = "conversation-details";

    const name = document.createElement("span");
    name.className = "conversation-name";
    name.textContent = "Linker Community";

    const preview = document.createElement("span");
    preview.className = "conversation-preview";
    preview.textContent = "Tap to open the community chat";

    details.append(name, preview);
    item.append(avatar, details);
    return item;
}

function renderConversationList(contacts) {
    conversationList.replaceChildren(renderCommunityItem());

    Object.entries(contacts || {}).forEach(([uid, contact]) => {
        const row = document.createElement("div");
        row.className = "contact-row";

        const item = document.createElement("button");
        item.type = "button";
        item.className = "conversation-item";
        item.dataset.chatType = "private";
        item.dataset.chatId = uid;

        const avatar = document.createElement("span");
        avatar.className = "conversation-avatar";
        avatar.append(createAvatarImage(contact.avatarId || chooseDefaultAvatar(uid), "avatar-illustration"));

        const details = document.createElement("span");
        details.className = "conversation-details";

        const name = document.createElement("span");
        name.className = "conversation-name";
        name.textContent = contact.name || contact.email;

        const preview = document.createElement("span");
        preview.className = "conversation-preview";
        preview.textContent = "Offline";
        preview.dataset.presenceFor = uid;

        const unreadBadge = document.createElement("span");
        unreadBadge.className = "unread-badge";
        unreadBadge.dataset.unreadFor = uid;
        updateUnreadBadge(unreadBadge, unreadCounts[uid] || 0);

        details.append(name, preview);
        preview.classList.toggle("is-online", presenceStates.get(uid)?.online === true);
        preview.classList.toggle("is-offline", presenceStates.get(uid)?.online !== true);
        preview.textContent = formatPresence(presenceStates.get(uid));
        item.append(avatar, details, unreadBadge);
        item.addEventListener("click", () => openPrivateChat(uid, contact));

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "remove-contact";
        removeButton.textContent = "×";
        removeButton.setAttribute("aria-label", `Remove ${contact.name || contact.email}`);
        removeButton.title = "Remove contact";
        removeButton.addEventListener("click", () => removeContact(uid, contact));

        row.append(item, removeButton);
        conversationList.append(row);
    });

    updateActiveConversation();
}

function unreadStorageKey(kind) {
    return `linker:${kind}:${currentUser?.uid || "guest"}`;
}

function loadUnreadState() {
    try {
        unreadCounts = JSON.parse(localStorage.getItem(unreadStorageKey("unread")) || "{}");
        lastReadAt = JSON.parse(localStorage.getItem(unreadStorageKey("last-read")) || "{}");
    } catch (error) {
        console.warn("Could not load local unread-message counts:", error);
        unreadCounts = {};
        lastReadAt = {};
    }
}

function saveUnreadState() {
    try {
        localStorage.setItem(unreadStorageKey("unread"), JSON.stringify(unreadCounts));
        localStorage.setItem(unreadStorageKey("last-read"), JSON.stringify(lastReadAt));
    } catch (error) {
        console.warn("Could not save local unread-message counts:", error);
    }
}

function updateUnreadBadge(badge, count) {
    badge.textContent = count > 99 ? "99+" : count ? String(count) : "";
    badge.hidden = count < 1;
    badge.setAttribute("aria-label", count ? `${count} unread messages` : "No unread messages");
}

function setUnreadCount(uid, count) {
    unreadCounts[uid] = Math.max(0, count);
    conversationList.querySelectorAll(`[data-unread-for="${CSS.escape(uid)}"]`).forEach(badge => {
        updateUnreadBadge(badge, unreadCounts[uid]);
    });
    saveUnreadState();
}

function markPrivateChatRead(uid) {
    lastReadAt[uid] = Date.now();
    setUnreadCount(uid, 0);
}

function receivePrivateMessage(uid, message) {
    if (!currentUser || message.userId === currentUser.uid) return;
    if (selectedChat.type === "private" && selectedChat.chatId === uid) {
        markPrivateChatRead(uid);
        return;
    }
    setUnreadCount(uid, (unreadCounts[uid] || 0) + 1);
}

function updateActiveConversation() {
    conversationList.querySelectorAll(".conversation-item").forEach(item => {
        const isActive = selectedChat.type === "community"
            ? item.dataset.chatType === "community"
            : item.dataset.chatType === "private" && item.dataset.chatId === selectedChat.chatId;
        item.classList.toggle("active", isActive);
    });
}

function formatPresence(presence) {
    if (presence?.online) return "Online";
    const lastSeen = Number(presence?.lastSeen);
    if (!lastSeen) return "Offline";
    const elapsed = Date.now() - lastSeen;
    if (elapsed < 60_000) return "Last seen just now";
    if (elapsed < 3_600_000) return `Last seen ${Math.floor(elapsed / 60_000)}m ago`;
    if (elapsed < 86_400_000) return `Last seen ${Math.floor(elapsed / 3_600_000)}h ago`;
    return `Last seen ${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(lastSeen)}`;
}

function applyPresence(uid, presence = {}) {
    const online = presence.online === true || Object.keys(presence.connections || {}).length > 0;
    const state = { online, lastSeen: presence.lastSeen || null };
    presenceStates.set(uid, state);

    conversationList.querySelectorAll(`[data-presence-for="${CSS.escape(uid)}"]`).forEach(element => {
        element.textContent = formatPresence(state);
        element.classList.toggle("is-online", online);
        element.classList.toggle("is-offline", !online);
    });

    if (selectedChat.type === "private" && selectedChat.chatId === uid) {
        chatStatus.replaceChildren();
        const indicator = document.createElement("span");
        indicator.className = `presence-indicator${online ? " is-online" : " is-offline"}`;
        indicator.setAttribute("aria-hidden", "true");
        chatStatus.append(indicator, document.createTextNode(formatPresence(state)));
    }
}

window.setInterval(() => {
    presenceStates.forEach((state, uid) => applyPresence(uid, state));
}, 15_000);

function stopPresenceListeners() {
    presenceListeners.forEach(listener => off(listener));
    presenceListeners.clear();
    presenceStates.clear();
}

function startPresenceListeners(contacts) {
    stopPresenceListeners();
    Object.keys(contacts || {}).forEach(uid => {
        const presenceRef = ref(database, `presence/${uid}`);
        presenceListeners.set(uid, presenceRef);
        onValue(presenceRef, snapshot => applyPresence(uid, snapshot.val() || {}), error => {
            console.error(`Could not load presence for contact ${uid}:`, error);
            applyPresence(uid);
        });
    });
}

async function stopOwnPresence() {
    stopPresenceConnectionListener?.();
    stopPresenceConnectionListener = null;
    if (!currentUser || !activePresenceConnectionRef) return;

    const uid = currentUser.uid;
    const connectionRef = activePresenceConnectionRef;
    activePresenceConnectionRef = null;
    try {
        await remove(connectionRef);
        const connectionsSnapshot = await get(ref(database, `presence/${uid}/connections`));
        if (!connectionsSnapshot.exists()) {
            await update(ref(database, `presence/${uid}`), { online: false, lastSeen: serverTimestamp() });
        }
    } catch (error) {
        console.warn("Could not clean up online presence:", error);
    }
}

function startOwnPresence(uid) {
    const connectedRef = ref(database, ".info/connected");
    stopPresenceConnectionListener = onValue(connectedRef, async snapshot => {
        if (snapshot.val() !== true || currentUser?.uid !== uid) return;

        const connectionsRef = ref(database, `presence/${uid}/connections`);
        const connectionRef = push(connectionsRef);
        const userPresenceRef = ref(database, `presence/${uid}`);
        try {
            await onDisconnect(connectionRef).remove();
            await onDisconnect(userPresenceRef).update({ online: false, lastSeen: serverTimestamp() });
            if (currentUser?.uid !== uid) return;
            activePresenceConnectionRef = connectionRef;
            await set(connectionRef, true);
            await update(userPresenceRef, { online: true });
        } catch (error) {
            console.error("Could not update online presence:", error);
        }
    });
}

function stopChatListeners() {
    if (activeCommunityListener) {
        off(activeCommunityListener);
        activeCommunityListener = null;
    }
    if (activePrivateListener) {
        off(activePrivateListener);
        activePrivateListener = null;
    }
    if (activePrivateRemovedListener) {
        off(activePrivateRemovedListener);
        activePrivateRemovedListener = null;
    }
}

function stopBackgroundChatListeners() {
    backgroundListenerGeneration += 1;
    backgroundChatListeners.forEach(listener => off(listener));
    backgroundChatListeners.clear();
}

function updateNotificationButton() {
    if (!notificationBtn) return;
    const hasNotifications = "Notification" in window;
    const permission = hasNotifications ? Notification.permission : "unsupported";
    notificationBtn.hidden = !currentUser || (!hasNotifications && !(window.AudioContext || window.webkitAudioContext));
    notificationBtn.textContent = permission === "granted"
        ? pushNotificationsEnabled ? "Push alerts on" : "Alerts on"
        : permission === "denied" ? "Sound only" : "Enable alerts";
    notificationBtn.disabled = false;
    notificationBtn.title = permission === "denied"
        ? "Allow notifications for this site in your browser settings"
        : pushNotificationsEnabled
            ? "Push alerts are enabled, including when Linker is closed"
            : messagingVapidKey
                ? "Enable browser alerts; push delivery also needs the Firebase messaging function deployed"
                : "Enable browser alerts; add the Firebase Web Push certificate key to finish closed-app alerts";
}

async function messagingClient() {
    if (!await isSupported()) return null;
    messaging ||= getMessaging(app);
    return messaging;
}

async function pushTokenKey(token) {
    const bytes = new TextEncoder().encode(token);
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    return [...digest].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

function pushSubscriptionStorageKey(uid) {
    return `linker:push-subscription:${uid}`;
}

async function ensurePushSubscription() {
    if (!currentUser || !("Notification" in window) || Notification.permission !== "granted" || !messagingVapidKey) return false;
    try {
        const client = await messagingClient();
        if (!client) return false;
        const registration = messageNotificationRegistration || await navigator.serviceWorker.ready;
        const token = await getToken(client, { vapidKey: messagingVapidKey, serviceWorkerRegistration: registration });
        if (!token) return false;

        const tokenKey = await pushTokenKey(token);
        await set(ref(database, `pushTokens/${currentUser.uid}/${tokenKey}`), token);
        activeMessagingToken = { uid: currentUser.uid, tokenKey };
        localStorage.setItem(pushSubscriptionStorageKey(currentUser.uid), JSON.stringify(activeMessagingToken));
        pushNotificationsEnabled = true;
        updateNotificationButton();
        return true;
    } catch (error) {
        pushNotificationsEnabled = false;
        console.warn("Could not register closed-app push alerts:", error);
        updateNotificationButton();
        return false;
    }
}

async function removePushSubscription() {
    let subscription = activeMessagingToken;
    if (!subscription) {
        try {
            const uid = currentUser?.uid;
            subscription = uid ? JSON.parse(localStorage.getItem(pushSubscriptionStorageKey(uid)) || "null") : null;
        } catch {
            subscription = null;
        }
    }
    if (!subscription?.uid || !subscription?.tokenKey) return;
    const { uid, tokenKey } = subscription;
    activeMessagingToken = null;
    pushNotificationsEnabled = false;
    localStorage.removeItem(pushSubscriptionStorageKey(uid));
    try {
        await remove(ref(database, `pushTokens/${uid}/${tokenKey}`));
    } catch (error) {
        console.warn("Could not remove this device's push subscription:", error);
    }
}

async function enableMessageAlerts() {
    let permissionRequest;
    if ("Notification" in window && Notification.permission === "default") {
        // Request synchronously from the click handler before awaiting audio setup.
        permissionRequest = Notification.requestPermission();
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass && !notificationAudioContext) {
        notificationAudioContext = new AudioContextClass();
    }
    if (notificationAudioContext?.state === "suspended") {
        await notificationAudioContext.resume();
    }
    if (permissionRequest) {
        await permissionRequest;
    }
    await registerMessageNotificationWorker();
    if ("Notification" in window && Notification.permission === "granted") await ensurePushSubscription();
    updateNotificationButton();
}

async function registerMessageNotificationWorker() {
    if (!("serviceWorker" in navigator) || !window.isSecureContext) return;
    try {
        await navigator.serviceWorker.register("./service-worker.js");
        messageNotificationRegistration = await navigator.serviceWorker.ready;
    } catch (error) {
        console.warn("Could not register the notification service worker:", error);
    }
}

function playMessageAlert() {
    if (!notificationAudioContext || notificationAudioContext.state !== "running") return;
    const now = notificationAudioContext.currentTime;
    const oscillator = notificationAudioContext.createOscillator();
    const overtone = notificationAudioContext.createOscillator();
    const gain = notificationAudioContext.createGain();
    const warmth = notificationAudioContext.createBiquadFilter();
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(196, now);
    oscillator.frequency.setValueAtTime(174.61, now + 0.24);
    overtone.type = "sine";
    overtone.frequency.setValueAtTime(392, now);
    overtone.frequency.setValueAtTime(349.23, now + 0.24);
    warmth.type = "lowpass";
    warmth.frequency.setValueAtTime(900, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.85, now + 0.05);
    gain.gain.setValueAtTime(0.68, now + 0.24);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    oscillator.connect(gain);
    overtone.connect(gain);
    gain.connect(warmth);
    warmth.connect(notificationAudioContext.destination);
    oscillator.start();
    overtone.start();
    oscillator.stop(now + 0.74);
    overtone.stop(now + 0.74);
}

function notifyIncomingMessage(message, contact, chatId) {
    if ((document.visibilityState === "visible" && document.hasFocus()) || !currentUser || message.userId === currentUser.uid) return;

    playMessageAlert();

    if (!pushNotificationsEnabled && "Notification" in window && Notification.permission === "granted") {
        const senderName = message.user || contact.name || contact.email || "A contact";
        const messageText = String(message.text || "New message").slice(0, 120);
        const options = {
            body: messageText,
            icon: "./img/logo.png",
            tag: `linker-${chatId}`,
            renotify: true,
            data: { contactUid: contact.uid, contactProfile: contact.profile }
        };
        if (messageNotificationRegistration) {
            messageNotificationRegistration.showNotification(`New message from ${senderName}`, options)
                .catch(error => console.warn("Could not show a message notification:", error));
        } else {
            try {
                const notice = new Notification(`New message from ${senderName}`, options);
                notice.onclick = () => {
                    window.focus();
                    openPrivateChat(contact.uid, contact.profile);
                    notice.close();
                };
                window.setTimeout(() => notice.close(), 8000);
            } catch (error) {
                console.warn("Could not show a message notification:", error);
            }
        }
    }
}

function startBackgroundChatListeners(contacts) {
    stopBackgroundChatListeners();
    if (!currentUser) return;
    const generation = backgroundListenerGeneration;
    const listenerUserId = currentUser.uid;

    Object.entries(contacts || {}).forEach(([uid, profile]) => {
        const chatId = getPrivateChatId(uid);
        const messagesQuery = query(ref(database, `privateChats/${chatId}/messages`), limitToLast(100));
        let knownMessageIds = new Set();
        let initialized = false;
        backgroundChatListeners.set(chatId, messagesQuery);
        if (!lastReadAt[uid]) lastReadAt[uid] = Date.now();
        onValue(messagesQuery, snapshot => {
            if (generation !== backgroundListenerGeneration || currentUser?.uid !== listenerUserId) return;
            const messages = snapshot.val() || {};
            const currentMessageIds = new Set(Object.keys(messages));
            if (!initialized) {
                const isOpen = selectedChat.type === "private" && selectedChat.chatId === uid;
                const unreadAtStart = isOpen ? 0 : Object.values(messages).filter(message =>
                    message && message.userId !== currentUser.uid && Number(message.timestamp) > lastReadAt[uid]
                ).length;
                if (isOpen) lastReadAt[uid] = Date.now();
                setUnreadCount(uid, unreadAtStart);
            } else {
                currentMessageIds.forEach(messageId => {
                    if (knownMessageIds.has(messageId)) return;
                    const message = messages[messageId];
                    if (message) {
                        receivePrivateMessage(uid, message);
                        notifyIncomingMessage(message, { uid, profile }, chatId);
                    }
                });
            }
            knownMessageIds = currentMessageIds;
            initialized = true;
        }, error => {
            console.error(`Could not monitor incoming messages for ${profile.name || profile.email}:`, error);
        });
    });
}

function showMessageReadError(error, chatType, chatId = null) {
    const stillSelected = chatType === "community"
        ? selectedChat.type === "community"
        : selectedChat.type === "private" && getPrivateChatId(selectedChat.chatId) === chatId;
    if (!stillSelected) return;

    console.error("Could not receive messages:", error);
    const reason = error.code === "PERMISSION_DENIED"
        ? chatType === "community"
            ? "Firebase denied access to community messages. Sign in and publish the latest database.rules.json rules to the configured Realtime Database."
            : "Firebase denied access to this private chat. Confirm both users are listed as participants and publish the latest database.rules.json rules."
        : error.message || "Check your connection and Firebase settings.";
    chatStatus.textContent = "Unable to receive messages";
    const errorNotice = document.createElement("div");
    errorNotice.className = "message-error";
    errorNotice.textContent = `Could not load messages: ${reason}`;
    chatBox.append(errorNotice);
}

function makeWelcome(title, message) {
    const welcome = document.createElement("div");
    welcome.className = "welcome-message";

    const heading = document.createElement("h2");
    heading.textContent = title;

    const description = document.createElement("p");
    description.textContent = message;

    const note = document.createElement("span");
    note.className = "encryption-note";
    const icon = document.createElement("span");
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "🔒";
    const noteText = document.createElement("span");
    noteText.textContent = selectedChat.type === "private"
        ? "Only you and this contact can see these messages"
        : currentUser ? "You’re signed in and ready to chat" : "Sign in to join the conversation";
    note.append(icon, noteText);

    welcome.append(heading, description, note);
    chatBox.replaceChildren(welcome);
}

function openCommunityChat() {
    stopChatListeners();
    selectedChat = { type: "community", chatId: null, name: "Linker Community" };
    chatTitle.textContent = "Linker Community";
    chatStatus.innerHTML = '<span class="online-dot"></span> Messages are shared with the community';
    headerTag.textContent = "COMMUNITY";
    chatAvatar.innerHTML = '<svg viewBox="0 0 24 24" focusable="false"><path d="M12 12a4.25 4.25 0 1 0 0-8.5 4.25 4.25 0 0 0 0 8.5Zm0 2c-4.4 0-8 2.24-8 5v1.5h16V19c0-2.76-3.6-5-8-5Z"/></svg>';
    makeWelcome("Welcome to Linker", "Say hello and start a conversation. Your messages will appear right here.");

    if (currentUser) {
        const messagesQuery = query(ref(database, "messages"), limitToLast(100));
        activeCommunityListener = messagesQuery;
        onChildAdded(messagesQuery, snapshot => {
            if (selectedChat.type !== "community") return;
            const data = snapshot.val();
            if (data) displayMessage(data.text, data.user, data.userId, data.timestamp, snapshot.key, "community", null, data.attachment);
        }, error => showMessageReadError(error, "community"));
        onChildRemoved(messagesQuery, snapshot => {
            if (selectedChat.type === "community") removeMessageDisplay(snapshot.key);
        });
    }

    const appShell = document.querySelector(".app");
    if (window.matchMedia("(max-width: 800px)").matches) {
        appShell?.classList.add("show-conversation");
    } else {
        appShell?.classList.remove("show-conversation");
    }
    updateActiveConversation();
}

function getPrivateChatId(otherUid, userUid = currentUser?.uid) {
    if (!userUid || !otherUid) throw new Error("Both user IDs are required for a private chat.");
    return [userUid, otherUid].sort().join("_");
}

async function removeContact(otherUid, contact) {
    const contactName = contact.name || contact.email || "this contact";
    if (!currentUser || !window.confirm(`Remove ${contactName} and delete your shared chat history?`)) return;

    const chatId = getPrivateChatId(otherUid);
    try {
        await update(ref(database), {
            [`contacts/${currentUser.uid}/${otherUid}`]: null,
            [`contacts/${otherUid}/${currentUser.uid}`]: null,
            [`privateChats/${chatId}`]: null
        });

        if (selectedChat.type === "private" && selectedChat.chatId === otherUid) {
            openCommunityChat();
        }
    } catch (error) {
        console.error("Could not remove contact:", error);
        alert(`Could not remove contact: ${error.code || error.message || "Check Firebase database rules."}`);
    }
}

function openPrivateChat(otherUid, contact) {
    if (!currentUser) return;
    markPrivateChatRead(otherUid);
    stopChatListeners();
    selectedChat = { type: "private", chatId: otherUid, name: contact.name || contact.email };

    chatTitle.textContent = selectedChat.name;
    chatStatus.textContent = contact.email;
    applyPresence(otherUid, presenceStates.get(otherUid) || {});
    headerTag.textContent = "PRIVATE";
    chatAvatar.replaceChildren(createAvatarImage(contact.avatarId || chooseDefaultAvatar(otherUid), "avatar-illustration"));
    makeWelcome(`Chat with ${selectedChat.name}`, "This conversation is private to you and this contact.");

    const chatId = getPrivateChatId(otherUid);
    const messagesQuery = query(ref(database, `privateChats/${chatId}/messages`), limitToLast(100));
    activePrivateListener = messagesQuery;
    activePrivateRemovedListener = messagesQuery;

    onChildAdded(messagesQuery, snapshot => {
        if (selectedChat.type !== "private" || getPrivateChatId(selectedChat.chatId) !== chatId) return;
        const data = snapshot.val();
        if (data) {
            receivePrivateMessage(otherUid, data);
            displayMessage(data.text, data.user, data.userId, data.timestamp, snapshot.key, "private", chatId, data.attachment);
        }
    }, error => showMessageReadError(error, "private", chatId));
    onChildRemoved(messagesQuery, snapshot => {
        if (selectedChat.type === "private" && getPrivateChatId(selectedChat.chatId) === chatId) {
            removeMessageDisplay(snapshot.key);
        }
    });

    document.querySelector(".app")?.classList.add("show-conversation");
    updateActiveConversation();
}

function displayMessage(message, userName, userId, timestamp, messageId, chatType, chatId = null, attachment = null) {
    chatBox.querySelector(".welcome-message")?.remove();

    const messageElement = document.createElement("div");
    messageElement.className = "message";
    messageElement.dataset.messageId = messageId;

    if (currentUser && userId === currentUser.uid) {
        messageElement.classList.add("message-own");
    } else {
        messageElement.classList.add("message-other");
    }

    const name = document.createElement("div");
    name.className = "message-name";
    name.textContent = userName;

    const text = document.createElement("div");
    text.className = "message-text";
    if (message) text.textContent = message;

    if (attachment?.url) {
        const fileLink = document.createElement("a");
        fileLink.className = "message-attachment";
        fileLink.href = attachment.url;
        fileLink.target = "_blank";
        fileLink.rel = "noopener noreferrer";
        fileLink.download = attachment.name || "";
        fileLink.textContent = `📎 ${attachment.name || "Download attachment"}`;

        if (attachment.contentType?.startsWith("image/")) {
            const imageLink = document.createElement("a");
            imageLink.href = attachment.url;
            imageLink.target = "_blank";
            imageLink.rel = "noopener noreferrer";
            imageLink.className = "message-image-link";
            const image = document.createElement("img");
            image.src = attachment.url;
            image.alt = attachment.name || "Shared image";
            image.loading = "lazy";
            imageLink.append(image);
            messageElement.append(imageLink);
        }
        messageElement.append(fileLink);
    }

    const time = document.createElement("time");
    time.className = "message-time";
    if (Number.isFinite(timestamp)) {
        time.dateTime = new Date(timestamp).toISOString();
        time.textContent = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(timestamp);
    } else {
        time.textContent = "Just now";
    }

    messageElement.append(name, text, time);

    if (currentUser && userId === currentUser.uid) {
        const deleteButton = document.createElement("button");
        deleteButton.className = "message-delete";
        deleteButton.type = "button";
        deleteButton.textContent = "Delete";
        deleteButton.addEventListener("click", async () => {
            try {
                const path = chatType === "private" ? `privateChats/${chatId}/messages/${messageId}` : `messages/${messageId}`;
                await remove(ref(database, path));
            } catch (error) {
                console.error(error);
                alert("Could not delete this message.");
            }
        });
        messageElement.append(deleteButton);
    }

    chatBox.append(messageElement);
    chatBox.scrollTop = chatBox.scrollHeight;
}

function removeMessageDisplay(messageId) {
    chatBox.querySelector(`[data-message-id="${CSS.escape(messageId)}"]`)?.remove();
}

async function sendMessage() {
    const text = messageInput.value.trim();
    if (!text || !currentUser) return;

    const message = {
        user: currentUser.displayName || currentUser.email,
        userId: currentUser.uid,
        text,
        timestamp: serverTimestamp()
    };

    try {
        if (selectedChat.type === "private") {
            const chatId = getPrivateChatId(selectedChat.chatId);
            await set(push(ref(database, `privateChats/${chatId}/messages`)), message);
        } else {
            await set(push(ref(database, "messages")), message);
        }
        messageInput.value = "";
        messageInput.focus();
    } catch (error) {
        console.error(error);
        const detail = error.code === "PERMISSION_DENIED"
            ? "Firebase denied this write. Verify that both contact UIDs are listed under this private chat's participants and publish the Realtime Database rules."
            : error.message || "Check your internet connection and Firebase settings.";
        alert(`Could not send the message: ${detail}`);
    }
}

async function uploadAndSendFile(file) {
    if (!file || !currentUser) return;
    if (file.size > MAX_UPLOAD_BYTES) {
        window.alert("Files must be 10 MB or smaller.");
        return;
    }

    attachBtn.disabled = true;
    const originalStatus = chatStatus.textContent;
    chatStatus.textContent = `Uploading ${file.name}…`;
    try {
        const fileId = crypto.randomUUID();
        const safeName = file.name.replace(/[\\/]/g, "_").slice(0, 180);
        const chatPath = selectedChat.type === "private"
            ? `privateChats/${getPrivateChatId(selectedChat.chatId)}`
            : "community";
        const objectPath = `${chatPath}/${currentUser.uid}/${fileId}-${safeName}`;
        const uploaded = await uploadBytes(storageRef(storage, objectPath), file, {
            contentType: file.type || "application/octet-stream",
            customMetadata: { ownerUid: currentUser.uid }
        });
        const url = await getDownloadURL(uploaded.ref);
        const message = {
            user: currentUser.displayName || currentUser.email,
            userId: currentUser.uid,
            text: "",
            timestamp: serverTimestamp(),
            attachment: {
                name: safeName,
                contentType: file.type || "application/octet-stream",
                size: file.size,
                url
            }
        };
        const messagesPath = selectedChat.type === "private"
            ? `privateChats/${getPrivateChatId(selectedChat.chatId)}/messages`
            : "messages";
        await set(push(ref(database, messagesPath)), message);
    } catch (error) {
        console.error("Could not upload attachment:", error);
        window.alert(`Could not upload the file: ${error.code || error.message || "Check Firebase Storage rules."}`);
    } finally {
        chatStatus.textContent = originalStatus;
        attachBtn.disabled = !currentUser;
        fileInput.value = "";
    }
}

function loadContacts() {
    stopContactsListener?.();
    stopContactsListener = null;

    if (!currentUser) {
        stopBackgroundChatListeners();
        renderConversationList({});
        return;
    }

    const uid = currentUser.uid;
    stopContactsListener = onValue(ref(database, `contacts/${uid}`), snapshot => {
        if (currentUser?.uid !== uid) return;
        const contacts = snapshot.val() || {};
        const contactIds = new Set(Object.keys(contacts));
        Object.keys(unreadCounts).forEach(contactUid => {
            if (!contactIds.has(contactUid)) delete unreadCounts[contactUid];
        });
        Object.keys(lastReadAt).forEach(contactUid => {
            if (!contactIds.has(contactUid)) delete lastReadAt[contactUid];
        });
        saveUnreadState();
        renderConversationList(contacts);
        startBackgroundChatListeners(contacts);
        startPresenceListeners(contacts);
    }, error => {
        if (currentUser?.uid !== uid) return;
        console.error(error);
        alert(`Could not load contacts: ${error.code || error.message || "Check your Realtime Database rules."}`);
    });
}

function encodeEmailKey(email) {
    return Array.from(new TextEncoder().encode(email.trim().toLowerCase()), byte =>
        byte.toString(16).padStart(2, "0")
    ).join("");
}

async function findRegisteredUserByEmail(email) {
    const normalizedEmail = email.trim().toLowerCase();

    const emailLookup = await get(ref(database, `userEmails/${encodeEmailKey(normalizedEmail)}`));
    const indexedUid = emailLookup.exists() ? emailLookup.val() : null;

    if (indexedUid) {
        const indexedUser = await get(ref(database, `users/${indexedUid}`));
        if (indexedUser.exists()) {
            const profile = indexedUser.val();
            if ((profile.email || "").trim().toLowerCase() === normalizedEmail) {
                return { uid: indexedUid, profile };
            }
        }
    }

    const usersSnapshot = await get(ref(database, "users"));
    if (!usersSnapshot.exists()) return null;

    const users = usersSnapshot.val() || {};
    for (const [uid, profile] of Object.entries(users)) {
        if ((profile.email || "").trim().toLowerCase() === normalizedEmail) {
            return { uid, profile };
        }
    }

    return null;
}

async function addContact(event) {
    event.preventDefault();
    if (!currentUser) return;

    const email = contactEmail.value.trim().toLowerCase();
    contactStatus.className = "contact-status";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        contactStatus.textContent = "Enter a valid email address.";
        contactStatus.classList.add("error");
        return;
    }
    if (email === (currentUser.email || "").toLowerCase()) {
        contactStatus.textContent = "You cannot add yourself.";
        contactStatus.classList.add("error");
        return;
    }

    addContactSubmit.disabled = true;
    contactStatus.textContent = "Searching...";

    try {
        const foundUser = await findRegisteredUserByEmail(email);

        if (!foundUser) {
            contactStatus.textContent = "No Linker account found with that email.";
            contactStatus.classList.add("error");
            return;
        }

        const me = {
            name: currentUser.displayName || currentUser.email,
            email: (currentUser.email || "").toLowerCase(),
            avatarId: selectedAvatarId
        };

        await set(ref(database, `contacts/${currentUser.uid}/${foundUser.uid}`), foundUser.profile);
        loadContacts();
        contactEmail.value = "";

        await set(ref(database, `contacts/${foundUser.uid}/${currentUser.uid}`), me);

        try {
            const chatId = getPrivateChatId(foundUser.uid, currentUser.uid);
            await update(ref(database), {
                [`privateChats/${chatId}/participants/${currentUser.uid}`]: true,
                [`privateChats/${chatId}/participants/${foundUser.uid}`]: true
            });
        } catch (setupError) {
            console.error("Both contact records were saved, but private chat setup failed:", setupError);
            contactStatus.textContent = `${foundUser.profile.name || foundUser.profile.email} was added to both contact lists, but the private chat could not be initialized. Check the Realtime Database rules.`;
            contactStatus.classList.add("error");
            return;
        }

        contactStatus.textContent = `${foundUser.profile.name || foundUser.profile.email} was added.`;
        contactStatus.classList.add("success");
        openPrivateChat(foundUser.uid, foundUser.profile);
        setTimeout(() => closeContactModal(), 700);
    } catch (error) {
        console.error("Could not add contact:", error);
        contactStatus.textContent = error.code === "PERMISSION_DENIED"
            ? "Firebase blocked writing one of the contact-list entries. Publish the latest database.rules.json rules, which allow the reciprocal contact entry, then try again."
            : `${error.code ? `${error.code}: ` : ""}${error.message || "Unknown Firebase error"}`;
        contactStatus.classList.add("error");
    } finally {
        addContactSubmit.disabled = false;
    }
}

function openContactModal() {
    addContactModal.hidden = false;
    contactStatus.textContent = "";
    contactStatus.className = "contact-status";
    setTimeout(() => contactEmail.focus(), 50);
}

function closeContactModal() {
    addContactModal.hidden = true;
    contactEmail.value = "";
}

function openAuthModal() {
    authMode = "signin";
    document.body.classList.add("auth-required");
    authModal.classList.add("auth-landing");
    authName.hidden = true;
    authNameLabel.hidden = true;
    authName.required = false;
    authAvatarChooser.hidden = true;
    resetEmailConfirmation.hidden = true;
    authSocialOptions.hidden = false;
    authPassword.hidden = false;
    authPassword.required = true;
    passwordResetBtn.hidden = false;
    authModal.hidden = false;
    document.getElementById("auth-title").textContent = currentUser ? "Sign in to Linker" : "Welcome to Linker";
    document.getElementById("auth-description").textContent = "Sign in or create an account to connect with your people.";
    authSubmit.textContent = "Sign in";
    authPassword.autocomplete = "current-password";
    authModeToggle.textContent = "Create a new account";
    authStatus.textContent = "";
    authStatus.className = "contact-status";
    setTimeout(() => authEmail.focus(), 50);
}

function closeAuthModal() {
    authModal.hidden = true;
    authModal.classList.remove("auth-landing");
    authForm.reset();
    authStatus.textContent = "";
}

function authErrorMessage(error) {
    const messages = {
        "auth/missing-display-name": "Enter the name you want people to see.",
        "auth/email-already-in-use": "That email is already registered. Use Sign in instead.",
        "auth/invalid-credential": "Incorrect email or password.",
        "auth/invalid-email": "Enter a valid email address.",
        "auth/user-not-found": "No account was found for that email.",
        "auth/weak-password": "Use a password with at least 6 characters.",
        "auth/popup-blocked": "Allow pop-ups and try Google sign-in again.",
        "auth/popup-closed-by-user": "Google sign-in was cancelled.",
        "auth/network-request-failed": "Check your internet connection and try again.",
        "auth/operation-not-allowed": "Email/password sign-in is not enabled in Firebase Authentication.",
        "auth/too-many-requests": "Too many attempts. Wait a moment and try again."
    };
    return messages[error.code] || `Could not authenticate: ${error.code || error.message}`;
}

async function submitAuth(event) {
    event.preventDefault();

    const email = authEmail.value.trim();
    const password = authPassword.value;
    let accountCreated = false;
    authStatus.className = "contact-status";
    authSubmit.disabled = true;

    try {
        if (authMode === "reset") {
            await sendPasswordResetEmail(auth, email);
            resetEmailAddress.textContent = email;
            resetEmailConfirmation.hidden = false;
            authStatus.textContent = "";
            authSubmit.textContent = "Resend reset email";
            return;
        }

        if (authMode === "register") {
            const displayName = authName.value.trim();
            const signupAvatarId = selectedAvatarId;
            if (!displayName) {
                throw { code: "auth/missing-display-name" };
            }
            const credential = await createUserWithEmailAndPassword(auth, email, password);
            accountCreated = true;
            try {
                await updateProfile(credential.user, { displayName });
            } catch (profileError) {
                console.warn("Account created, but the Auth display name could not be updated:", profileError);
            }
            authStatus.textContent = "Account created. You are signed in.";
            authStatus.classList.add("success");

            const profile = {
                name: displayName,
                email: email.toLowerCase(),
                avatarId: signupAvatarId,
                updatedAt: serverTimestamp()
            };
            try {
                await update(ref(database), {
                    [`users/${credential.user.uid}`]: profile,
                    [`userEmails/${encodeEmailKey(email)}`]: credential.user.uid
                });
            } catch (databaseError) {
                console.error("Account created, but database profile sync failed:", databaseError);
                authStatus.textContent = "Account created and signed in, but the profile could not sync to Realtime Database. Check that the latest database rules are published.";
                authStatus.className = "contact-status error";
            }
        } else {
            await signInWithEmailAndPassword(auth, email, password);
        }
        setTimeout(closeAuthModal, 500);
    } catch (error) {
        console.error("Authentication failed:", error);
        authStatus.textContent = accountCreated
            ? "Account created and signed in, but some profile information could not be saved. Check Firebase Realtime Database rules."
            : authErrorMessage(error);
        authStatus.classList.add("error");
    } finally {
        authSubmit.disabled = false;
    }
}

loginBtn.addEventListener("click", async () => {
    if (currentUser) {
        await removePushSubscription();
        await signOut(auth);
    } else {
        openAuthModal();
    }
});

notificationBtn?.addEventListener("click", async () => {
    notificationBtn.disabled = true;
    try {
        await enableMessageAlerts();
    } catch (error) {
        console.error("Could not enable message alerts:", error);
    } finally {
        updateNotificationButton();
    }
});

sendBtn.addEventListener("click", sendMessage);
emojiBtn.addEventListener("click", () => {
    if (emojiPicker.childElementCount === 0) renderEmojiPicker();
    emojiPicker.hidden = !emojiPicker.hidden;
    emojiBtn.setAttribute("aria-expanded", String(!emojiPicker.hidden));
});
attachBtn.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => uploadAndSendFile(fileInput.files?.[0]));
document.addEventListener("click", event => {
    if (!emojiPicker.contains(event.target) && event.target !== emojiBtn) {
        emojiPicker.hidden = true;
        emojiBtn.setAttribute("aria-expanded", "false");
    }
});
messageInput.addEventListener("keydown", event => {
    if (event.key === "Enter") sendMessage();
});
addContactOpen.addEventListener("click", openContactModal);
addContactForm.addEventListener("submit", addContact);
backToChats.addEventListener("click", () => document.querySelector(".app")?.classList.remove("show-conversation"));
document.querySelectorAll("[data-close-modal]").forEach(element => element.addEventListener("click", closeContactModal));

authModeToggle.addEventListener("click", () => {
    if (authMode === "reset") {
        openAuthModal();
        return;
    }
    authMode = authMode === "signin" ? "register" : "signin";
    const registering = authMode === "register";
    authName.hidden = !registering;
    authNameLabel.hidden = !registering;
    authName.required = registering;
    authAvatarChooser.hidden = !registering;
    if (registering) {
        selectedAvatarId = AVATAR_LIBRARY.find(avatar => avatar.category === "feminine").id;
        showAvatarPreview(selectedAvatarId);
    }
    resetEmailConfirmation.hidden = true;
    authSocialOptions.hidden = false;
    authPassword.hidden = false;
    authPassword.required = true;
    passwordResetBtn.hidden = registering;
    document.getElementById("auth-title").textContent = registering ? "Create a Linker account" : "Sign in to Linker";
    document.getElementById("auth-description").textContent = registering
        ? "Enter an email and password to create your account."
        : "Use your email and password or continue with Google.";
    authSubmit.textContent = registering ? "Create account" : "Sign in";
    authPassword.autocomplete = registering ? "new-password" : "current-password";
    authPassword.value = "";
    authModeToggle.textContent = registering ? "Already have an account? Sign in" : "Create a new account";
    authStatus.textContent = "";
});

googleLoginBtn.addEventListener("click", async () => {
    googleLoginBtn.disabled = true;
    try {
        await signInWithPopup(auth, provider);
        closeAuthModal();
    } catch (error) {
        console.error("Google sign-in failed:", error);
        authStatus.textContent = authErrorMessage(error);
        authStatus.classList.add("error");
    } finally {
        googleLoginBtn.disabled = false;
    }
});

authForm.addEventListener("submit", submitAuth);
document.querySelectorAll("[data-close-auth]").forEach(element =>
    element.addEventListener("click", closeAuthModal)
);

if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", event => {
        if (event.data?.type !== "open-private-chat" || !currentUser) return;
        const contact = event.data.contactProfile || {};
        openPrivateChat(event.data.contactUid, contact);
    });
}

onAuthStateChanged(auth, async user => {
    stopContactsListener?.();
    stopContactsListener = null;
    stopBackgroundChatListeners();
    await stopOwnPresence();
    if (!user) await removePushSubscription();
    currentUser = user;
    updateNotificationButton();
    if (user && "Notification" in window && Notification.permission === "granted") {
        registerMessageNotificationWorker();
    }

    if (!user) {
        unreadCounts = {};
        lastReadAt = {};
        document.body.classList.add("auth-required");
        userInfo.textContent = "You are not logged in";
        loginBtn.textContent = "Sign in";
        if (accountAvatar) {
            accountAvatar.textContent = "L";
            accountAvatar.replaceChildren();
            accountAvatar.removeAttribute("role");
            accountAvatar.removeAttribute("tabindex");
        }
        addContactOpen.disabled = true;
        messageInput.disabled = true;
        messageInput.placeholder = "Sign in to send a message";
        sendBtn.disabled = true;
        attachBtn.disabled = true;
        emojiBtn.disabled = true;
        stopChatListeners();
        stopPresenceListeners();
        renderConversationList({});
        openCommunityChat();
        openAuthModal();
        return;
    }

    loadUnreadState();
    document.body.classList.remove("auth-required");
    userInfo.textContent = `You are logged in as ${user.displayName || user.email}`;
    loginBtn.textContent = "Log out";
    addContactOpen.disabled = false;
    messageInput.disabled = false;
    messageInput.placeholder = "Type a message";
    sendBtn.disabled = false;
    attachBtn.disabled = false;
    emojiBtn.disabled = false;

    const email = (user.email || "").toLowerCase();
    let existingAvatarId = "";
    try {
        const existingProfile = await get(ref(database, `users/${user.uid}`));
        existingAvatarId = existingProfile.val()?.avatarId || "";
    } catch (error) {
        console.warn("Could not load saved avatar; using a default:", error);
    }
    selectedAvatarId = existingAvatarId || (authMode === "register" ? selectedAvatarId : chooseDefaultAvatar(user.uid));
    renderAccountAvatar(selectedAvatarId);

    const profile = {
        name: user.displayName || email || "Linker user",
        email,
        avatarId: selectedAvatarId,
        updatedAt: serverTimestamp()
    };

    try {
        const updates = {
            [`users/${user.uid}`]: profile
        };
        if (email) {
            updates[`userEmails/${encodeEmailKey(email)}`] = user.uid;
        }
        await update(ref(database), updates);
    } catch (error) {
        console.error("Could not save the user profile:", error);
        authStatus.textContent = "You are signed in, but your profile could not sync to Realtime Database. Check that the latest database rules are published.";
        authStatus.classList.add("error");
    }

    loadContacts();
    startOwnPresence(user.uid);
    openCommunityChat();
    const requestedChatUid = new URL(window.location.href).searchParams.get("openChat");
    if (requestedChatUid) {
        window.history.replaceState({}, "", window.location.pathname);
        try {
            const contactSnapshot = await get(ref(database, `contacts/${user.uid}/${requestedChatUid}`));
            if (contactSnapshot.exists()) openPrivateChat(requestedChatUid, contactSnapshot.val());
        } catch (error) {
            console.warn("Could not open the contact from this notification:", error);
        }
    }
    if ("Notification" in window && Notification.permission === "granted") {
        await registerMessageNotificationWorker();
        await ensurePushSubscription();
    }
});

passwordResetBtn.addEventListener("click", () => {
    authMode = "reset";
    resetEmailConfirmation.hidden = true;
    authPassword.hidden = true;
    authPassword.required = false;
    authName.hidden = true;
    authNameLabel.hidden = true;
    authAvatarChooser.hidden = true;
    authSocialOptions.hidden = true;
    passwordResetBtn.hidden = true;
    authSubmit.textContent = "Send reset link";
    authModeToggle.textContent = "Back to sign in";
    document.getElementById("auth-title").textContent = "Reset your password";
    document.getElementById("auth-description").textContent = "We’ll email you a secure link to choose a new password.";
    authStatus.textContent = "";
    authStatus.className = "contact-status";
});

function openAvatarPicker() {
    if (!currentUser && authMode !== "register") return;
    pendingAvatarId = selectedAvatarId;
    renderAvatarGrid(avatarForId(pendingAvatarId).category);
    avatarModal.hidden = false;
}

function closeAvatarPicker() {
    avatarModal.hidden = true;
}

chooseAvatarBtn.addEventListener("click", openAvatarPicker);
if (accountAvatar) {
    accountAvatar.style.cursor = "pointer";
    accountAvatar.title = "Choose an avatar";
    accountAvatar.setAttribute("role", "button");
    accountAvatar.setAttribute("tabindex", "0");
    accountAvatar.addEventListener("click", openAvatarPicker);
    accountAvatar.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openAvatarPicker();
        }
    });
}

document.querySelectorAll("[data-close-avatar]").forEach(element => element.addEventListener("click", closeAvatarPicker));
document.querySelectorAll("[data-avatar-category]").forEach(button => {
    button.addEventListener("click", () => renderAvatarGrid(button.dataset.avatarCategory));
});

avatarConfirm.addEventListener("click", async () => {
    selectedAvatarId = pendingAvatarId;
    if (!currentUser || !authModal.hidden) {
        showAvatarPreview(selectedAvatarId);
        closeAvatarPicker();
        return;
    }

    avatarConfirm.disabled = true;
    userInfo.textContent = "Saving avatar…";
    try {
        const updates = {
            [`users/${currentUser.uid}/avatarId`]: selectedAvatarId,
            [`users/${currentUser.uid}/updatedAt`]: serverTimestamp()
        };
        const contactsSnapshot = await get(ref(database, `contacts/${currentUser.uid}`));
        Object.keys(contactsSnapshot.val() || {}).forEach(contactUid => {
            updates[`contacts/${contactUid}/${currentUser.uid}/avatarId`] = selectedAvatarId;
        });
        await update(ref(database), updates);
        renderAccountAvatar(selectedAvatarId);
        closeAvatarPicker();
        userInfo.textContent = `You are logged in as ${currentUser.displayName || currentUser.email}`;
        if (selectedChat.type === "private") {
            const selectedContact = contactsSnapshot.val()?.[selectedChat.chatId];
            if (selectedContact) openPrivateChat(selectedChat.chatId, { ...selectedContact, avatarId: selectedAvatarId });
        }
        if (currentUser) loadContacts();
    } catch (error) {
        console.error("Could not save avatar selection:", error);
        userInfo.textContent = "Could not save avatar";
        window.alert("Could not save your avatar. Please check your connection and try again.");
    } finally {
        avatarConfirm.disabled = false;
    }
});
