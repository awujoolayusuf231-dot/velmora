"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export function PwaExperience() {
  const [showLaunch, setShowLaunch] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      const register = () => navigator.serviceWorker.register("/sw.js").catch((error) => console.error("Velmora service worker registration failed:", error));
      if (document.readyState === "complete") void register();
      else window.addEventListener("load", register, { once: true });
    }
    try {
      if (window.matchMedia("(max-width: 760px)").matches && !window.matchMedia("(prefers-reduced-motion: reduce)").matches && !sessionStorage.getItem("velmora-launch-seen")) {
        setShowLaunch(true);
        sessionStorage.setItem("velmora-launch-seen", "1");
        const timer = window.setTimeout(() => setShowLaunch(false), 1050);
        return () => window.clearTimeout(timer);
      }
    } catch { /* Storage can be unavailable in private browsing. */ }
  }, []);

  useEffect(() => {
    const onInstall = (event: Event) => { event.preventDefault(); setInstallPrompt(event as InstallPromptEvent); };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener("beforeinstallprompt", onInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onInstall); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  async function installApp() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  }

  return <>
    {showLaunch && <div className="pwa-launch" role="status" aria-label="Welcome to Velmora"><div className="pwa-launch-inner"><div className="pwa-launch-mark">velmora<span>.</span></div><div className="pwa-launch-line" /><div className="pwa-launch-caption">Discover more. Live better.</div></div></div>}
    {installPrompt && <button className="pwa-install" onClick={installApp}><Download size={15} style={{ display: "inline", verticalAlign: "middle", marginRight: 6 }} />Install Velmora</button>}
  </>;
}
