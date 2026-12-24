import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
    getAuth,
    GoogleAuthProvider,
    createUserWithEmailAndPassword,
    onAuthStateChanged,
    signInWithEmailAndPassword,
    signInWithPopup,
    signOut,
    updateProfile
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import {
    getDatabase,
    get,
    limitToLast,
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

const loginBtn = document.getElementById("login-btn");
const userInfo = document.getElementById("user-info");
const messageInput = document.getElementById("message-input");
const sendBtn = document.getElementById("send-btn");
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
const authEmail = document.getElementById("auth-email");
const authPassword = document.getElementById("auth-password");
const authStatus = document.getElementById("auth-status");
const authSubmit = document.getElementById("auth-submit");
const authModeToggle = document.getElementById("auth-mode-toggle");
const googleLoginBtn = document.getElementById("google-login-btn");

let currentUser = null;
let selectedChat = { type: "community", chatId: null, name: "Linker Community" };
let activeCommunityListener = null;
let activePrivateListener = null;
let activePrivateRemovedListener = null;
let stopContactsListener = null;
let authMode = "signin";

function initials(name) {
    if (!name) return "L";
    return name.split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase();
}

function makeWelcome(title, description) {
    chatBox.replaceChildren();
    const welcome = document.createElement("div");
    welcome.className = "welcome-message";

    const heading = document.createElement("h2");
    heading.textContent = title;

    const text = document.createElement("p");
    text.textContent = description;

    const note = document.createElement("span");
    note.className = "encryption-note";
    note.id = "welcome-note-text";
    note.textContent = currentUser ? "You’re signed in and ready to chat" : "Sign in to join the conversation";

    welcome.append(heading, text, note);
    chatBox.append(welcome);
}

function renderCommunityItem() {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "conversation-item";
    item.dataset.chatType = "community";

    const avatar = document.createElement("span");
    avatar.className = "conversation-avatar community-avatar";
    avatar.textContent = "L";

    const details = document.createElement("span");
    details.className = "conversation-details";
    details.innerHTML = '<span class="conversation-name">Linker Community</span><span class="conversation-preview">Tap to open the community chat</span>';

    item.append(avatar, details);
    item.addEventListener("click", () => openCommunityChat());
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
        avatar.textContent = initials(contact.name || contact.email);

        const details = document.createElement("span");
        details.className = "conversation-details";

        const name = document.createElement("span");
        name.className = "conversation-name";
        name.textContent = contact.name || contact.email;

        const preview = document.createElement("span");
        preview.className = "conversation-preview";
        preview.textContent = contact.email;

        details.append(name, preview);
        item.append(avatar, details);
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

function updateActiveConversation() {
    conversationList.querySelectorAll(".conversation-item").forEach(item => {
        const isActive = selectedChat.type === "community"
            ? item.dataset.chatType === "community"
            : item.dataset.chatType === "private" && item.dataset.chatId === selectedChat.chatId;
        item.classList.toggle("active", isActive);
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

function showMessageReadError(error, chatType, chatId = null) {
    const stillSelected = chatType === "community"
        ? selectedChat.type === "community"
        : selectedChat.type === "private" && getPrivateChatId(selectedChat.chatId) === chatId;
    if (!stillSelected) return;

    console.error("Could not receive messages:", error);
    const reason = error.code === "PERMISSION_DENIED"
        ? "Access denied. Confirm both users are chat participants and publish the database rules."
        : error.message || "Check your connection and Firebase settings.";
    chatStatus.textContent = "Unable to receive messages";
    const errorNotice = document.createElement("div");
    errorNotice.className = "message-error";
    errorNotice.textContent = `Could not load messages: ${reason}`;
    chatBox.append(errorNotice);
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
            if (data) displayMessage(data.text, data.user, data.userId, data.timestamp, snapshot.key, "community");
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
    stopChatListeners();
    selectedChat = { type: "private", chatId: otherUid, name: contact.name || contact.email };

    chatTitle.textContent = selectedChat.name;
    chatStatus.textContent = contact.email;
    headerTag.textContent = "PRIVATE";
    chatAvatar.textContent = initials(selectedChat.name);
    chatAvatar.style.background = "#7a9e8d";
    makeWelcome(`Chat with ${selectedChat.name}`, "This conversation is private to you and this contact.");

    const chatId = getPrivateChatId(otherUid);
    const messagesQuery = query(ref(database, `privateChats/${chatId}/messages`), limitToLast(100));
    activePrivateListener = messagesQuery;
    activePrivateRemovedListener = messagesQuery;

    onChildAdded(messagesQuery, snapshot => {
        if (selectedChat.type !== "private" || getPrivateChatId(selectedChat.chatId) !== chatId) return;
        const data = snapshot.val();
        if (data) displayMessage(data.text, data.user, data.userId, data.timestamp, snapshot.key, "private", chatId);
    }, error => showMessageReadError(error, "private", chatId));
    onChildRemoved(messagesQuery, snapshot => {
        if (selectedChat.type === "private" && getPrivateChatId(selectedChat.chatId) === chatId) {
            removeMessageDisplay(snapshot.key);
        }
    });

    document.querySelector(".app")?.classList.add("show-conversation");
    updateActiveConversation();
}

function displayMessage(message, userName, userId, timestamp, messageId, chatType, chatId = null) {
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
    text.textContent = message;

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

function loadContacts() {
    stopContactsListener?.();
    stopContactsListener = null;

    if (!currentUser) {
        renderConversationList({});
        return;
    }

    const uid = currentUser.uid;
    stopContactsListener = onValue(ref(database, `contacts/${uid}`), snapshot => {
        if (currentUser?.uid !== uid) return;
        renderConversationList(snapshot.val() || {});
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
            photoURL: currentUser.photoURL || null
        };

        await update(ref(database), {
            [`contacts/${currentUser.uid}/${foundUser.uid}`]: foundUser.profile,
            [`contacts/${foundUser.uid}/${currentUser.uid}`]: me,
            [`privateChats/${getPrivateChatId(foundUser.uid, currentUser.uid)}/participants/${currentUser.uid}`]: true,
            [`privateChats/${getPrivateChatId(foundUser.uid, currentUser.uid)}/participants/${foundUser.uid}`]: true
        });

        contactStatus.textContent = `${foundUser.profile.name || foundUser.profile.email} was added.`;
        contactStatus.classList.add("success");
        contactEmail.value = "";
        openPrivateChat(foundUser.uid, foundUser.profile);
        setTimeout(() => closeContactModal(), 700);
    } catch (error) {
        console.error("Could not add contact:", error);
        contactStatus.textContent = error.code === "PERMISSION_DENIED"
            ? "Firebase blocked adding the contact or creating the shared chat. Publish the latest database.rules.json rules, then try again."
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
    authName.hidden = true;
    authNameLabel.hidden = true;
    authName.required = false;
    authModal.hidden = false;
    document.getElementById("auth-title").textContent = "Sign in to Linker";
    document.getElementById("auth-description").textContent = "Use your email and password or continue with Google.";
    authSubmit.textContent = "Sign in";
    authPassword.autocomplete = "current-password";
    authModeToggle.textContent = "Create a new account";
    authStatus.textContent = "";
    authStatus.className = "contact-status";
    setTimeout(() => authEmail.focus(), 50);
}

function closeAuthModal() {
    authModal.hidden = true;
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
        if (authMode === "register") {
            const displayName = authName.value.trim();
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
                photoURL: credential.user.photoURL || null,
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
        await signOut(auth);
    } else {
        openAuthModal();
    }
});

sendBtn.addEventListener("click", sendMessage);
messageInput.addEventListener("keydown", event => {
    if (event.key === "Enter") sendMessage();
});
addContactOpen.addEventListener("click", openContactModal);
addContactForm.addEventListener("submit", addContact);
backToChats.addEventListener("click", () => document.querySelector(".app")?.classList.remove("show-conversation"));
document.querySelectorAll("[data-close-modal]").forEach(element => element.addEventListener("click", closeContactModal));

authModeToggle.addEventListener("click", () => {
    authMode = authMode === "signin" ? "register" : "signin";
    const registering = authMode === "register";
    authName.hidden = !registering;
    authNameLabel.hidden = !registering;
    authName.required = registering;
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

onAuthStateChanged(auth, async user => {
    stopContactsListener?.();
    stopContactsListener = null;
    currentUser = user;

    if (!user) {
        userInfo.textContent = "You are not logged in";
        loginBtn.textContent = "Sign in";
        if (accountAvatar) {
            accountAvatar.textContent = "L";
            accountAvatar.replaceChildren();
            accountAvatar.textContent = "L";
        }
        addContactOpen.disabled = true;
        messageInput.disabled = true;
        messageInput.placeholder = "Sign in to send a message";
        sendBtn.disabled = true;
        stopChatListeners();
        renderConversationList({});
        openCommunityChat();
        return;
    }

    userInfo.textContent = `You are logged in as ${user.displayName || user.email}`;
    loginBtn.textContent = "Log out";
    if (accountAvatar) {
        accountAvatar.replaceChildren();
        if (user.photoURL) {
            const photo = document.createElement("img");
            photo.src = user.photoURL;
            photo.alt = "";
            accountAvatar.append(photo);
        } else {
            accountAvatar.textContent = initials(user.displayName || user.email);
        }
    }
    addContactOpen.disabled = false;
    messageInput.disabled = false;
    messageInput.placeholder = "Type a message";
    sendBtn.disabled = false;

    const email = (user.email || "").toLowerCase();
    const profile = {
        name: user.displayName || email || "Linker user",
        email,
        photoURL: user.photoURL || null,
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
    openCommunityChat();
});
