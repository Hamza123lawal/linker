import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
    getAuth,
    GoogleAuthProvider,
    onAuthStateChanged,
    signInWithPopup,
    signOut
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import {
    getDatabase,
    limitToLast,
    onChildAdded,
    onChildRemoved,
    push,
    query,
    ref,
    remove,
    serverTimestamp,
    set
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-database.js";

// Get the HTML elements
const loginBtn = document.getElementById("login-btn");
const userInfo = document.getElementById("user-info");
const messageInput = document.getElementById("message-input");
const sendBtn = document.getElementById("send-btn");
const chatBox = document.getElementById("chat-box");
const clearChatBtn = document.getElementById("clear-chat-btn");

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

let currentUser = null;
let messagesListenerStarted = false;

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
        } else {
            alert("Could not log in with Google. Check the Firebase configuration and console.");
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
        sendBtn.disabled = false;
        clearChatBtn.disabled = false;

        startMessagesListener();
    } else {
        userInfo.textContent = "You are not logged in";
        loginBtn.textContent = "Login with Google";
        loginBtn.disabled = false;
        messageInput.disabled = true;
        sendBtn.disabled = true;
        clearChatBtn.disabled = true;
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

// Clear chat history
clearChatBtn.addEventListener("click", async function () {
    if (!currentUser) {
        alert("Please log in first.");
        return;
    }

    if (!confirm("Clear all messages for everyone?")) {
        return;
    }

    try {
        await remove(messagesRef);
        clearChatDisplay();
    } catch (error) {
        console.error("Could not clear chat:", error);
        alert("Could not clear chat. Check the Firebase database rules.");
    }
});

function clearChatDisplay() {
    chatBox.replaceChildren();

    const welcomeMessage = document.createElement("div");
    welcomeMessage.classList.add("welcome-message");

    const heading = document.createElement("h3");
    heading.textContent = "Welcome!";

    const text = document.createElement("p");
    text.textContent = "Start connecting with people.";

    welcomeMessage.appendChild(heading);
    welcomeMessage.appendChild(text);
    chatBox.appendChild(welcomeMessage);
}

// Allow Enter key to send messages
messageInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
        sendMessage();
    }
});
