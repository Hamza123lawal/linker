importScripts("https://www.gstatic.com/firebasejs/11.1.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/11.1.0/firebase-messaging-compat.js");

firebase.initializeApp({
    apiKey: "AIzaSyABNZQgmI3ipEpMuwxsXWoyTGyMHnmnxMs",
    authDomain: "mychatapp-int.firebaseapp.com",
    databaseURL: "https://mychatapp-int-default-rtdb.firebaseio.com",
    projectId: "mychatapp-int",
    storageBucket: "mychatapp-int.firebasestorage.app",
    messagingSenderId: "36628387977",
    appId: "1:36628387977:web:46ccf92b260193381f8e58"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage(payload => {
    const data = payload.data || {};
    const title = payload.notification?.title || data.title || "New Linker message";
    const options = {
        body: payload.notification?.body || data.body || "You have a new message.",
        icon: "./img/logo.png",
        tag: data.tag || `linker-${data.chatId || "message"}`,
        renotify: true,
        data: {
            contactUid: data.contactUid,
            contactProfile: data.contactProfile ? JSON.parse(data.contactProfile) : null
        }
    };
    return self.registration.showNotification(title, options);
});

self.addEventListener("notificationclick", event => {
    event.notification.close();
    const { contactUid, contactProfile } = event.notification.data || {};

    event.waitUntil((async () => {
        const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        for (const client of windows) {
            if ("focus" in client) {
                await client.focus();
                if (contactUid) client.postMessage({ type: "open-private-chat", contactUid, contactProfile });
                return;
            }
        }
        const target = new URL("./", self.location.href);
        if (contactUid) target.searchParams.set("openChat", contactUid);
        await self.clients.openWindow(target.href);
    })());
});
