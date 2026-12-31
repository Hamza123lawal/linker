# Closed-app web push setup

The web client and Cloud Function are prepared for Firebase Cloud Messaging (FCM). Closed-app delivery needs one Firebase Console value before it can run:

1. In Firebase Console, open **Project settings → Cloud Messaging → Web Push certificates** and generate/copy the key pair's public key (VAPID key).
2. Put that public key in the `content` value of the `firebase-messaging-vapid-key` meta tag in `index.html`. The key is public; do not put a service-account key in the frontend.
3. Enable Cloud Messaging and deploy the Realtime Database token rules and the Cloud Function with `firebase deploy --only database,functions`.
4. Deploy the updated static files and ask each signed-in user to click **Enable alerts** once and allow notifications. Existing users who already granted notification permission will register when they next open Linker.

Firebase Cloud Functions deployment may require the project to use the Blaze billing plan. The Admin SDK credentials are supplied by the deployed Firebase environment; no service-account secret belongs in this repository.

The `notifyPrivateMessage` function sends pushes only for new private-chat messages. The existing in-page listener continues to provide sound and foreground/background-tab notifications while Linker is running.
