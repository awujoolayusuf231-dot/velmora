export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const config = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
  };
  const source = `
self.addEventListener("notificationclick", function(event) {
  event.notification.close();
  var href = event.notification && event.notification.data && event.notification.data.href;
  var target = new URL(href || "/account", self.location.origin);
  if (target.origin !== self.location.origin) target = new URL("/account", self.location.origin);
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(function(list) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].url.startsWith(self.location.origin) && "focus" in list[i]) {
        list[i].navigate(target.href);
        return list[i].focus();
      }
    }
    return clients.openWindow(target.href);
  }));
});
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");
var config = ${JSON.stringify(config)};
if (config.apiKey && config.projectId && config.messagingSenderId && config.appId) {
  firebase.initializeApp(config);
  var messaging = firebase.messaging();
  messaging.onBackgroundMessage(function(payload) {
    if (payload.notification) return;
    var data = payload.data || {};
    self.registration.showNotification(data.title || "Velmora update", {
      body: data.body || "You have a new update.",
      icon: "/icon-192.png",
      data: { href: data.href || "/account" }
    });
  });
}`;
  return new Response(source, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-store",
      "Service-Worker-Allowed": "/",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
