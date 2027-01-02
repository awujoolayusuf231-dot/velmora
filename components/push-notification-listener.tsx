"use client";

import { useEffect } from "react";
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

type FirebaseBrowserConfig = { config: Record<string, string>; vapidKey: string };
const WORKER_SCOPE = "/firebase-cloud-messaging-push-scope/";
const APP_SCRIPT = "https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js";
const MESSAGING_SCRIPT = "https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js";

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

export function PushNotificationListener() {
  useEffect(() => {
    let active = true;
    let generation = 0;
    let unsubscribeMessage: (() => void) | undefined;
    const supabase = createClient();

    async function attach(userId: string, currentGeneration: number) {
      try {
        if (!("Notification" in window) || Notification.permission !== "granted" || !("serviceWorker" in navigator)) return;
        const { data: device, error: deviceError } = await supabase
          .from("notification_devices")
          .select("id")
          .eq("user_id", userId)
          .eq("platform", "web")
          .eq("enabled", true)
          .limit(1)
          .maybeSingle();
        if (deviceError || !device || !active || currentGeneration !== generation) return;

        const response = await fetch("/api/firebase-config", { cache: "no-store" });
        if (!response.ok) throw new Error("Firebase notification configuration is unavailable.");
        const config = await response.json() as FirebaseBrowserConfig;
        if (!config.vapidKey || !Object.values(config.config).every(Boolean)) return;

        await loadScript(APP_SCRIPT);
        await loadScript(MESSAGING_SCRIPT);
        if (!window.firebase) throw new Error("Firebase messaging SDK did not initialize.");
        if (!window.firebase.apps.length) window.firebase.initializeApp(config.config);
        const messaging = window.firebase.messaging();
        if (messaging.isSupported && !(await messaging.isSupported())) return;

        let registration = await navigator.serviceWorker.getRegistration(WORKER_SCOPE);
        if (!registration) registration = await navigator.serviceWorker.register("/api/firebase-messaging-sw", { scope: WORKER_SCOPE });
        if (!registration.active) {
          const worker = registration.installing || registration.waiting;
          if (worker) {
            await new Promise<void>((resolve, reject) => {
              if (worker.state === "activated") return resolve();
              worker.addEventListener("statechange", () => {
                if (worker.state === "activated") resolve();
                if (worker.state === "redundant") reject(new Error("Firebase notification service worker could not activate."));
              });
            });
          }
        }
        if (!active || currentGeneration !== generation) return;

        unsubscribeMessage?.();
        unsubscribeMessage = messaging.onMessage(async (payload) => {
          if (!active || Notification.permission !== "granted") return;
          const title = payload.notification?.title || payload.data?.title || "Velmora update";
          const body = payload.notification?.body || payload.data?.body || "You have a new update.";
          const rawHref = payload.data?.href || "/account";
          const href = rawHref.startsWith("/") && !rawHref.startsWith("//") ? rawHref : "/account";
          const currentRegistration = await navigator.serviceWorker.getRegistration(WORKER_SCOPE);
          if (!currentRegistration) return;
          await currentRegistration.showNotification(title, {
            body,
            icon: payload.notification?.icon || "/icon-192.png",
            badge: "/icon-192.png",
            data: { href },
            tag: payload.data?.notification_id || undefined,
          });
        });
      } catch (error) {
        console.warn("Velmora foreground push listener could not start:", error);
      }
    }

    async function syncSession() {
      const currentGeneration = ++generation;
      unsubscribeMessage?.();
      unsubscribeMessage = undefined;
      const { data: { user } } = await supabase.auth.getUser();
      if (active && user && currentGeneration === generation) void attach(user.id, currentGeneration);
    }
    void syncSession();
    const { data: authListener } = supabase.auth.onAuthStateChange(() => { window.setTimeout(() => { void syncSession(); }, 0); });
    const onDeviceRegistered = () => { window.setTimeout(() => { void syncSession(); }, 0); };
    window.addEventListener("velmora-notification-device-registered", onDeviceRegistered);

    return () => {
      active = false;
      generation++;
      unsubscribeMessage?.();
      authListener.subscription.unsubscribe();
      window.removeEventListener("velmora-notification-device-registered", onDeviceRegistered);
    };
  }, []);

  return null;
}
