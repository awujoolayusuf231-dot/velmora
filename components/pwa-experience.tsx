"use client";

import { useEffect, useState } from "react";
import { Download, X, Share, PlusSquare } from "lucide-react";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export function PwaExperience() {
  const [showLaunch, setShowLaunch] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [showInstall, setShowInstall] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      const register = () => navigator.serviceWorker.register("/sw.js").catch((error) => console.error("Velmora service worker registration failed:", error));
      if (document.readyState === "complete") void register();
      else window.addEventListener("load", register, { once: true });
    }

    const standalone = window.matchMedia("(display-mode: standalone)").matches || (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    const ios = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    setIsIOS(ios);
    if (!standalone) {
      const timer = window.setTimeout(() => {
        if (!sessionStorage.getItem("velmora-install-dismissed")) setShowInstall(true);
      }, 2200);
      return () => window.clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    if (window.matchMedia("(max-width: 760px)").matches && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      try {
        if (!sessionStorage.getItem("velmora-launch-seen")) {
          setShowLaunch(true);
          sessionStorage.setItem("velmora-launch-seen", "1");
          const timer = window.setTimeout(() => setShowLaunch(false), 1050);
          return () => window.clearTimeout(timer);
        }
      } catch { /* Storage can be unavailable in private browsing. */ }
    }
  }, []);

  useEffect(() => {
    const onInstall = (event: Event) => { event.preventDefault(); setInstallPrompt(event as InstallPromptEvent); };
    const onInstalled = () => { setInstallPrompt(null); setShowInstall(false); };
    window.addEventListener("beforeinstallprompt", onInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onInstall); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  function dismissInstall() {
    setShowInstall(false);
    try { sessionStorage.setItem("velmora-install-dismissed", "1"); } catch { /* Ignore unavailable storage. */ }
  }

  async function installApp() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    setInstallPrompt(null);
    if (choice.outcome === "accepted") setShowInstall(false);
  }

  return <>
    {showLaunch && <div className="pwa-launch" role="status" aria-label="Welcome to Velmora"><div className="pwa-launch-inner"><div className="pwa-launch-mark">velmora<span>.</span></div><div className="pwa-launch-line" /><div className="pwa-launch-caption">Discover more. Live better.</div></div></div>}
    {showInstall && <div className="pwa-install-backdrop" role="presentation">
      <section className="pwa-install-dialog" role="dialog" aria-modal="true" aria-labelledby="pwa-install-title">
        <button className="pwa-install-close" onClick={dismissInstall} aria-label="Close installation prompt"><X size={19}/></button>
        <div className="pwa-install-icon" aria-hidden="true"><span>v<span>.</span></span></div>
        <span className="pwa-install-kicker">SHOP WITH EASE</span>
        <h2 id="pwa-install-title">Take Velmora with you.</h2>
        <p>Install the Velmora app for a smoother, app-like shopping experience right from your home screen.</p>
        {installPrompt ? <button className="pwa-install-action" onClick={installApp}><Download size={17}/> Install Velmora</button> : isIOS ? <div className="pwa-install-help"><span><Share size={16}/> Tap <b>Share</b> in Safari</span><span><PlusSquare size={16}/> Choose <b>Add to Home Screen</b></span></div> : <div className="pwa-install-help"><span>Open your browser menu and choose <b>Install app</b> or <b>Add to Home screen</b>.</span></div>}
        <button className="pwa-install-later" onClick={dismissInstall}>Maybe later</button>
      </section>
    </div>}
  </>;
}
