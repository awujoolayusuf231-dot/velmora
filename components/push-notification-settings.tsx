"use client";

import { useState } from "react";
import { BellRing, LoaderCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

declare global {
  interface Window {
    firebase?: {
      apps: unknown[];
      initializeApp: (config: Record<string, string>) => unknown;
      messaging: () => {
        isSupported?: () => Promise<boolean>;
        getToken: (options: { vapidKey: string; serviceWorkerRegistration: ServiceWorkerRegistration }) => Promise<string>;
      };
    };
  }
}

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
};

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[data-firebase-src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === "true") return resolve();
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Firebase SDK could not load.")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.dataset.firebaseSrc = src;
    script.onload = () => { script.dataset.loaded = "true"; resolve(); };
    script.onerror = () => reject(new Error("Firebase SDK could not load."));
    document.head.appendChild(script);
  });
}

export function PushNotificationSettings() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [enabled, setEnabled] = useState(false);

  async function enablePush() {
    setBusy(true);
    setMessage("");
    try {
      if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
        throw new Error("This browser does not support web push notifications.");
      }
      const required = Object.values(firebaseConfig).every(Boolean) && Boolean(process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY);
      if (!required) throw new Error("Firebase web configuration is not complete in Vercel yet.");
      const supabase = createClient();
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Please sign in again before enabling notifications.");

      const permission = await Notification.requestPermission();
      if (permission !== "granted") throw new Error("Notification permission was not granted. You can enable it in your browser settings.");
      await loadScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
      await loadScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");
      if (!window.firebase) throw new Error("Firebase SDK did not initialize.");
      if (!window.firebase.apps.length) window.firebase.initializeApp(firebaseConfig);
      const messaging = window.firebase.messaging();
      if (messaging.isSupported && !(await messaging.isSupported())) throw new Error("Firebase messaging is not supported in this browser.");
      const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
      await navigator.serviceWorker.ready;
      const token = await messaging.getToken({
        vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY!,
        serviceWorkerRegistration: registration,
      });
      if (!token) throw new Error("Firebase did not return a device token. Please try again.");
      const { error } = await supabase.from("notification_devices").upsert({
        user_id: user.id,
        token,
        platform: "web",
        enabled: true,
        last_seen_at: new Date().toISOString(),
      }, { onConflict: "token" });
      if (error) throw new Error("Your device could not be registered. Please try again.");
      setEnabled(true);
      setMessage("Push notifications are enabled on this device.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to enable push notifications.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2"><BellRing size={17} className="text-[#c9142d]"/><div><p className="text-sm font-semibold">Browser push notifications</p><p className="text-xs text-neutral-500">Get order updates on this device.</p></div></div>
        <button type="button" onClick={enablePush} disabled={busy || enabled} className="inline-flex items-center gap-2 rounded-lg bg-[#c9142d] px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
          {busy ? <LoaderCircle size={14} className="animate-spin"/> : null}
          {enabled ? "Enabled" : busy ? "Enabling…" : "Enable notifications"}
        </button>
      </div>
      {message && <p role="status" className="mt-3 text-xs text-neutral-600">{message}</p>}
    </div>
  );
}
