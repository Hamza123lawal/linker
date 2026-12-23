import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
    getAuth,
    GoogleAuthProvider,
    onAuthStateChanged,
    signInWithPopup,
    signOut
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import {
    get,
    getDatabase,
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

// Get the HTML elements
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

// Firebase web configuration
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
const googleProvider = new GoogleAuthProvider();
const database = getDatabase(app);
const messagesRef = ref(database, "messages");
const userContactsRef = ref(database, "user-contacts");
const userStatusRef = ref(database, "user-status");

let currentUser = null;
let messagesListenerStarted = false;
let currentChatId = null;
let currentChatName = null;
let currentChatAvatar = null;
let currentChatStatus = null;

function startMessagesListener() {
    if (messagesListenerStarted) {
        return;
    }

    messagesListenerStarted = true;
    const messagesQuery = query(messagesRef, limitToLast(100));

    onChildAdded(messagesQuery, function (snapshot) {
        const messageData = snapshot.val();
        displayMessage(messageData.text, messageData.user, messageData.userId, messageData.timestamp, snapshot.key);
    }, function (error) {
        console.error("Could not load messages:", error);
        alert("Could not load chat messages. Check your Firebase Realtime Database rules.");
    });

    onChildRemoved(messagesQuery, function (snapshot) {
        removeMessageDisplay(snapshot.key);
    });
}

loginBtn.addEventListener("click", async function () {
    if (currentUser) {
        await signOut(auth);
        return;
    }

    try {
        await signInWithPopup(auth, googleProvider);
    } catch (error) {
        console.error("Google login failed:", error);

        if (error.code === "auth/popup-blocked") {
            alert("The Google login window was blocked. Please allow pop-ups and try again.");
        } else if (error.code === "auth/popup-closed-by-user") {
            // The user closed the login window.
        } else if (error.code === "auth/unauthorized-domain") {
            alert(`This site is not authorized for Firebase sign-in: ${window.location.hostname}. Add this exact host under Firebase Authentication > Settings > Authorized domains.`);
        } else {
            alert(`Could not log in with Google. Error: ${error.code || "unknown"}. ${error.message || "Check the browser console for details."}`);
        }
    }
});

onAuthStateChanged(auth, function (user) {
    currentUser = user;

    if (user) {
        userInfo.textContent = `You are logged in as ${user.displayName || user.email}`;
        loginBtn.textContent = "Log out";
        loginBtn.disabled = false;
        messageInput.disabled = false;
        messageInput.placeholder = "Type a message";
        sendBtn.disabled = false;
        const welcomeNoteText = document.getElementById("welcome-note-text");
        if (welcomeNoteText) {
            welcomeNoteText.textContent = "You’re signed in and ready to chat";
        }

        startMessagesListener();
        loadUserContacts();
        updateUserStatus("online");
    } else {
        userInfo.textContent = "You are not logged in";
        loginBtn.textContent = "Login with Google";
        loginBtn.disabled = false;
        messageInput.disabled = true;
        messageInput.placeholder = "Sign in to send a message";
        sendBtn.disabled = true;
        const welcomeNoteText = document.getElementById("welcome-note-text");
        if (welcomeNoteText) {
            welcomeNoteText.textContent = "Sign in to join the conversation";
        }

        clearChatDisplay();
        off(userStatusRef);
    }
});

// Send a message
sendBtn.addEventListener("click", sendMessage);

function sendMessage() {
    const message = messageInput.value.trim();

    if (message === "") {
        return;
    }

    if (!currentUser) {
        alert("Please log in first.");
        return;
    }

    const newMessageRef = push(messagesRef);
    set(newMessageRef, {
        user: currentUser.displayName || currentUser.email,
        userId: currentUser.uid,
        text: message,
        timestamp: serverTimestamp()
    }).catch(function (error) {
        console.error("Could not send message:", error);
        alert("Could not send message. Check the Firebase Realtime Database rules.");
    });

    messageInput.value = "";
    messageInput.focus();
}

function displayMessage(message, userName, userId, timestamp, messageId) {
    const welcomeMessage = document.querySelector(".welcome-message");
    if (welcomeMessage) {
        welcomeMessage.remove();
    }

    const messageElement = document.createElement("div");
    messageElement.classList.add("message");
    messageElement.dataset.messageId = messageId;
    messageElement.dataset.userId = userId;

    if (currentUser && userId === currentUser.uid) {
        messageElement.classList.add("message-own");
    } else {
        messageElement.classList.add("message-other");
    }

    const nameElement = document.createElement("div");
    nameElement.classList.add("message-name");
    nameElement.textContent = userName;

    const textElement = document.createElement("div");
    textElement.textContent = message;

    const timeElement = document.createElement("time");
    timeElement.classList.add("message-time");
    if (Number.isFinite(timestamp)) {
        timeElement.dateTime = new Date(timestamp).toISOString();
        timeElement.textContent = new Intl.DateTimeFormat(undefined, {
            hour: "numeric",
            minute: "2-digit"
        }).format(timestamp);
    } else {
        timeElement.textContent = "Just now";
    }

    messageElement.appendChild(nameElement);
    messageElement.appendChild(textElement);
    messageElement.appendChild(timeElement);

    if (currentUser && userId === currentUser.uid) {
        const deleteButton = document.createElement("button");
        deleteButton.classList.add("message-delete");
        deleteButton.type = "button";
        deleteButton.textContent = "Delete";
        deleteButton.setAttribute("aria-label", "Delete your message");
        deleteButton.addEventListener("click", async function () {
            try {
                await remove(ref(database, `messages/${messageId}`));
            } catch (error) {
                console.error("Could not delete message:", error);
                alert("Could not delete message. Check the Firebase database rules.");
            }
        });
        messageElement.appendChild(deleteButton);
    }

    chatBox.appendChild(messageElement);
    chatBox.scrollTop = chatBox.scrollHeight;
}

function removeMessageDisplay(messageId) {
    const messageElement = chatBox.querySelector(`[data-message-id="${messageId}"]`);
    if (messageElement) {
        messageElement.remove();
    }

    if (!chatBox.querySelector(".message")) {
        clearChatDisplay();
    }
}

function clearChatDisplay() {
    chatBox.replaceChildren();

    const welcomeMessage = document.createElement("div");
    welcomeMessage.classList.add("welcome-message");

    const icon = document.createElement("span");
    icon.classList.add("welcome-icon");
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "✦";

    const heading = document.createElement("h2");
    heading.textContent = "Welcome to Linker";

    const text = document.createElement("p");
    text.textContent = "Say hello and start a conversation. Your messages will appear right here.";

    const note = document.createElement("span");
    note.classList.add("encryption-note");
    note.id = "welcome-note-text";
    note.textContent = currentUser ? "You’re signed in and ready to chat" : "Sign in to join the conversation";

    welcomeMessage.appendChild(icon);
    welcomeMessage.appendChild(heading);
    welcomeMessage.appendChild(text);
    welcomeMessage.appendChild(note);
    chatBox.appendChild(welcomeMessage);
}

// Load user contacts
function loadUserContacts() {
    if (!currentUser) {
        return;
    }

    const userContactsQuery = query(userContactsRef, orderByChild("userId"), equalTo(currentUser.uid));

    onValue(userContactsQuery, function (snapshot) {
        conversationList.innerHTML = "";

        snapshot.forEach(function (childSnapshot) {
            const contactData = childSnapshot.val();
            displayContact(contactData, childSnapshot.key);
        });

        if (snapshot.size === 0) {
            conversationList.innerHTML = "<div class='no-contacts'>No contacts found. Add some contacts to start chatting.</div>";
        }
    }, function (error) {
        console.error("Could not load contacts:", error);
        alert("Could not load contacts. Check your Firebase Realtime Database rules.");
    });
}

function displayContact(contactData, contactId) {
    const contactElement = document.createElement("div");
    contactElement.classList.add("contact");
    contactElement.dataset.contactId = contactId;

    const avatarElement = document.createElement("div");
    avatarElement.classList.add("contact-avatar");
    avatarElement.style.backgroundImage = `url(${contactData.avatar || "default-avatar.png"})`;
    contactElement.appendChild(avatarElement);

    const infoElement = document.createElement("div");
    infoElement.classList.add("contact-info");

    const nameElement = document.createElement("div");
    nameElement.classList.add("contact-name");
    nameElement.textContent = contactData.name || "Unnamed Contact";
    infoElement.appendChild(nameElement);

    const statusElement = document.createElement("div");
    statusElement.classList.add("contact-status");
    statusElement.textContent = contactData.status || "No status";
    infoElement.appendChild(statusElement);

    contactElement.appendChild(infoElement);

    contactElement.addEventListener("click", function () {
        openChat(contactId, contactData.name, contactData.avatar, contactData.status);
    });

    conversationList.appendChild(contactElement);
}

// Open chat with a contact
function openChat(contactId, contactName, contactAvatar, contactStatus) {
    currentChatId = contactId;
    currentChatName = contactName;
    currentChatAvatar = contactAvatar;
    currentChatStatus = contactStatus;

    chatTitle.textContent = contactName;
    chatStatus.textContent = contactStatus;
    chatAvatar.style.backgroundImage = `url(${contactAvatar || "default-avatar.png"})`;

    loadChatHistory(contactId);
    startPrivateChatListener(contactId);

    backToChats.classList.remove("hidden");
    chatBox.classList.remove("hidden");
    conversationList.classList.add("hidden");
}

backToChats.addEventListener("click", function () {
    closeChat();
});

function closeChat() {
    currentChatId = null;
    currentChatName = null;
    currentChatAvatar = null;
    currentChatStatus = null;

    backToChats.classList.add("hidden");
    chatBox.classList.add("hidden");
    conversationList.classList.remove("hidden");

    clearChatDisplay();
    off(messagesRef, currentChatId);
}

// Load chat history for a private chat
function loadChatHistory(contactId) {
    const chatQuery = query(messagesRef, orderByChild("timestamp"), limitToLast(100));

    onChildAdded(chatQuery, function (snapshot) {
        const messageData = snapshot.val();

        if (messageData.userId === currentUser.uid || messageData.userId === contactId) {
            displayMessage(messageData.text, messageData.user, messageData.userId, messageData.timestamp, snapshot.key);
        }
    }, function (error) {
        console.error("Could not load chat history:", error);
        alert("Could not load chat history. Check your Firebase Realtime Database rules.");
    });
}

// Start listening to a private chat
function startPrivateChatListener(contactId) {
    const chatQuery = query(messagesRef, orderByChild("timestamp"), limitToLast(100));

    onChildAdded(chatQuery, function (snapshot) {
        const messageData = snapshot.val();

        if (messageData.userId === currentUser.uid || messageData.userId === contactId) {
            displayMessage(messageData.text, messageData.user, messageData.userId, messageData.timestamp, snapshot.key);
        }
    }, function (error) {
        console.error("Could not start private chat listener:", error);
        alert("Could not start private chat listener. Check your Firebase Realtime Database rules.");
    });
}

// Add a new contact
addContactSubmit.addEventListener("click", function (event) {
    event.preventDefault();

    const email = contactEmail.value.trim();
    const status = contactStatus.value.trim() || "Hey there! I am using Linker.";

    if (email === "") {
        alert("Please enter an email address.");
        return;
    }

    if (!validateEmail(email)) {
        alert("Please enter a valid email address.");
        return;
    }

    const newContactRef = push(userContactsRef);
    set(newContactRef, {
        userId: currentUser.uid,
        email: email,
        status: status,
        avatar: null
    }).then(function () {
        contactEmail.value = "";
        contactStatus.value = "";
        addContactModal.classList.add("hidden");
        loadUserContacts();
    }).catch(function (error) {
        console.error("Could not add contact:", error);
        alert("Could not add contact. Check your Firebase Realtime Database rules.");
    });
});

function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(String(email).toLowerCase());
}

// Update user status
function updateUserStatus(status) {
    if (!currentUser) {
        return;
    }

    const userStatusRef = ref(database, `user-status/${currentUser.uid}`);
    set(userStatusRef, {
        status: status,
        lastSeen: serverTimestamp()
    }).catch(function (error) {
        console.error("Could not update status:", error);
    });
}

// Allow Enter key to send messages
messageInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
        sendMessage();
    }
});

window.addEventListener("beforeunload", function () {
    updateUserStatus("offline");
});
