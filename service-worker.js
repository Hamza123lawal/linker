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
        await self.clients.openWindow("./");
    })());
});
