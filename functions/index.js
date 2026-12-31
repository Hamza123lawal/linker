const { initializeApp } = require("firebase-admin/app");
const { getDatabase } = require("firebase-admin/database");
const { getMessaging } = require("firebase-admin/messaging");
const { onValueCreated } = require("firebase-functions/v2/database");
const { logger } = require("firebase-functions");

initializeApp({ databaseURL: "https://mychatapp-int-default-rtdb.firebaseio.com" });

exports.notifyPrivateMessage = onValueCreated(
    {
        ref: "/privateChats/{chatId}/messages/{messageId}",
        region: "us-central1"
    },
    async event => {
        const message = event.data.val();
        const chatId = event.params.chatId;
        if (!message?.userId || !message.user || message.userId === "") return;

        const participantsSnapshot = await getDatabase()
            .ref(`privateChats/${chatId}/participants`)
            .get();
        const participants = participantsSnapshot.val() || {};
        const recipientUids = Object.keys(participants)
            .filter(uid => participants[uid] === true && uid !== message.userId);

        await Promise.all(recipientUids.map(async recipientUid => {
            const tokensSnapshot = await getDatabase().ref(`pushTokens/${recipientUid}`).get();
            const tokenEntries = Object.entries(tokensSnapshot.val() || {});
            if (tokenEntries.length === 0) return;

            const contactSnapshot = await getDatabase()
                .ref(`contacts/${recipientUid}/${message.userId}`)
                .get();
            const contactProfile = contactSnapshot.val() || { name: message.user };
            const payload = {
                data: {
                    title: `New message from ${message.user}`,
                    body: String(message.text || "Sent an attachment").slice(0, 120),
                    tag: `linker-${chatId}`,
                    chatId,
                    contactUid: message.userId,
                    contactProfile: JSON.stringify({
                        name: contactProfile.name || message.user,
                        email: contactProfile.email || "",
                        avatarId: contactProfile.avatarId || ""
                    })
                },
                webpush: { headers: { Urgency: "high" } }
            };
            const result = await getMessaging().sendEachForMulticast({
                tokens: tokenEntries.map(([, token]) => token),
                ...payload
            });

            const staleTokens = [];
            result.responses.forEach((response, index) => {
                const code = response.error?.code;
                if (code === "messaging/registration-token-not-registered" || code === "messaging/invalid-registration-token") {
                    staleTokens.push(tokenEntries[index][0]);
                } else if (!response.success) {
                    logger.warn("Push delivery failed", { recipientUid, code });
                }
            });
            if (staleTokens.length) {
                const cleanup = {};
                staleTokens.forEach(tokenKey => { cleanup[tokenKey] = null; });
                await getDatabase().ref(`pushTokens/${recipientUid}`).update(cleanup);
            }
        }));
    }
);
