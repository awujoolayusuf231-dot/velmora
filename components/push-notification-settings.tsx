"use client";

import { useEffect, useState } from "react";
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
        onMessage: (callback: (payload: { notification?: { title?: string; body?: string; icon?: string }; data?: Record<string, string> }) => void) => () => void;
      };
    };
  }
}

type FirebaseBrowserConfig = {
  config: Record<string, string>;
  vapidKey: string;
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
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    async function syncEnabledState() {
      try {
        if (!("Notification" in window) || Notification.permission !== "granted") {
          if (active) setEnabled(false);
          return;
        }
        const supabase = createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!user || !active) return;
        const { data, error } = await supabase.from("notification_devices").select("id").eq("user_id", user.id).eq("platform", "web").eq("enabled", true).limit(1).maybeSingle();
        if (error) throw error;
        if (active) setEnabled(Boolean(data));
        if (data && active) {
          const configResponse = await fetch("/api/firebase-config", { cache: "no-store" });
          if (!configResponse.ok) throw new Error("Could not restore notification listener.");
          const browserConfig = await configResponse.json() as FirebaseBrowserConfig;
          await loadScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
          await loadScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");
          if (!window.firebase) throw new Error("Firebase SDK did not initialize.");
          if (!window.firebase.apps.length) window.firebase.initializeApp(browserConfig.config);
          const messaging = window.firebase.messaging();
          unsubscribe = messaging.onMessage(async payload => {
            if (Notification.permission !== "granted") return;
            const title = payload.notification?.title || payload.data?.title || "Velmora update";
            const body = payload.notification?.body || payload.data?.body || "You have a new update.";
            const href = payload.data?.href || "/account";
            const registration = await navigator.serviceWorker.getRegistration("/firebase-cloud-messaging-push-scope/");
            if (!registration) return;
            await registration.showNotification(title, { body, icon: payload.notification?.icon || "/icon-192.png", data: { href: href.startsWith("/") ? href : "/account" }, tag: payload.data?.notification_id || undefined });
          });
        }
      } catch (error) {
        if (active) setMessage(error instanceof Error ? "Could not verify notification status: " + error.message : "Could not verify notification status.");
      } finally {
        if (active) setChecking(false);
      }
    }
    void syncEnabledState();
    return () => { active = false; unsubscribe?.(); };
  }, []);

  async function enablePush() {
    setBusy(true);
    setMessage("");
    try {
      if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
        throw new Error("This browser does not support web push notifications.");
      }
      const supabase = createClient();
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Please sign in again before enabling notifications.");

      const configResponse = await fetch("/api/firebase-config", { cache: "no-store" });
      if (!configResponse.ok) throw new Error("Firebase web configuration is not complete in Vercel yet.");
      const browserConfig = await configResponse.json() as FirebaseBrowserConfig;
      if (!browserConfig.vapidKey || !Object.values(browserConfig.config).every(Boolean)) {
        throw new Error("Firebase web configuration is not complete in Vercel yet.");
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") throw new Error("Notification permission was not granted. You can enable it in your browser settings.");
      await loadScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
      await loadScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");
      if (!window.firebase) throw new Error("Firebase SDK did not initialize.");
      if (!window.firebase.apps.length) window.firebase.initializeApp(browserConfig.config);
      const messaging = window.firebase.messaging();
      if (messaging.isSupported && !(await messaging.isSupported())) throw new Error("Firebase messaging is not supported in this browser.");
      const registration = await navigator.serviceWorker.register("/api/firebase-messaging-sw", { scope: "/firebase-cloud-messaging-push-scope/" });
      if (!registration.active) {
        const worker = registration.installing || registration.waiting;
        if (!worker) throw new Error("Firebase notification service worker did not start.");
        await new Promise<void>((resolve, reject) => {
          worker.addEventListener("statechange", () => {
            if (worker.state === "activated") resolve();
            if (worker.state === "redundant") reject(new Error("Firebase notification service worker could not activate."));
          });
        });
      }
      // Foreground FCM messages do not display automatically. Ask the service
      // worker to show a system notification while the Velmora tab is open.
      messaging.onMessage(async (payload) => {
        if (Notification.permission !== "granted") return;
        const title = payload.notification?.title || payload.data?.title || "Velmora update";
        const body = payload.notification?.body || payload.data?.body || "You have a new update.";
        const href = payload.data?.href || "/account";
        const safeHref = href.startsWith("/") ? href : "/account";
        const activeRegistration = await navigator.serviceWorker.ready;
        await activeRegistration.showNotification(title, {
          body,
          icon: payload.notification?.icon || "/icon-192.png",
          data: { href: safeHref },
          tag: payload.data?.notification_id || undefined,
        });
      });
      const token = await messaging.getToken({
        vapidKey: browserConfig.vapidKey,
        serviceWorkerRegistration: registration,
      });
      if (!token) throw new Error("Firebase did not return a device token. Please try again.");
      const { data: savedDeviceId, error } = await supabase.rpc("register_velmora_notification_device", { p_token: token });
      if (error) throw new Error("Device registration failed: " + error.message);
      if (!savedDeviceId) throw new Error("Velmora could not confirm this device registration. Please try again.");
      setEnabled(true);
      await registration.showNotification("Velmora notifications are active", {
        body: "This is a test alert. You can now receive Velmora updates on this device.",
        icon: "/icon-192.png", badge: "/icon-192.png",
        tag: "velmora-notification-activation-test", data: { href: "/account" },
      });
      setMessage("Notifications are enabled. A test notification has been displayed on this device.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to enable push notifications.");
    } finally {
      setBusy(false);
    }
  }

  async function showTestNotification() {
    try {
      if (!("Notification" in window) || Notification.permission !== "granted") throw new Error("Allow notifications in your browser settings before running the test.");
      const registration = await navigator.serviceWorker.getRegistration("/firebase-cloud-messaging-push-scope/");
      if (!registration) throw new Error("The Velmora notification service worker is not registered. Please disable and enable notifications again.");
      await registration.showNotification("Velmora test notification", {
        body: "Success! Browser pop-up notifications are working on this device.",
        icon: "/icon-192.png", badge: "/icon-192.png",
        tag: "velmora-manual-notification-test", data: { href: "/account" },
      });
      setMessage("Test notification displayed. This confirms browser pop-ups; a real server push is tested when Velmora sends an order update.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to display the test notification."); }
  }

  return (
    <div className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2"><BellRing size={17} className="text-[#c9142d]"/><div><p className="text-sm font-semibold">Browser push notifications</p><p className="text-xs text-neutral-500">Get order updates on this device.</p></div></div>
        <button type="button" onClick={enablePush} disabled={busy || checking || enabled} className="inline-flex items-center gap-2 rounded-lg bg-[#c9142d] px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
          {busy ? <LoaderCircle size={14} className="animate-spin"/> : null}
          {checking ? "Checking…" : enabled ? "Active on this device" : busy ? "Enabling…" : "Enable notifications"}
        </button>
      </div>
      {enabled && <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><p role="status" className="text-xs font-medium text-emerald-700">Active on this device · Registration saved</p><button type="button" onClick={showTestNotification} className="rounded-lg border border-[#c9142d]/25 bg-white px-3 py-2 text-xs font-semibold text-[#c9142d] hover:bg-red-50">Show test notification</button></div>}{message && <p role="status" className="mt-3 text-xs text-neutral-600">{message}</p>}
    </div>
  );
}
