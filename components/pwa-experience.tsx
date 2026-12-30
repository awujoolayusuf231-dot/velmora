"use client";

import { useEffect, useState } from "react";
import { Download, X, Share, PlusSquare, Smartphone } from "lucide-react";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export function PwaExperience() {
  const [showLaunch, setShowLaunch] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [showInstall, setShowInstall] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [platform, setPlatform] = useState<"ios" | "android" | "other">("other");

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      const register = () => navigator.serviceWorker.register("/sw.js").catch((error) => console.error("Velmora service worker registration failed:", error));
      if (document.readyState === "complete") void register();
      else window.addEventListener("load", register, { once: true });
    }

    const ua = window.navigator.userAgent;
    const ios = /iphone|ipad|ipod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    setPlatform(ios ? "ios" : /android/i.test(ua) ? "android" : "other");

    const standalone = window.matchMedia("(display-mode: standalone)").matches || (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!standalone) {
      const timer = window.setTimeout(() => {
        try {
          if (!sessionStorage.getItem("velmora-install-dismissed-v3")) setShowInstall(true);
        } catch {
          setShowInstall(true);
        }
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
    const onInstalled = () => { setInstallPrompt(null); setShowInstall(false); setShowHelp(false); };
    window.addEventListener("beforeinstallprompt", onInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onInstall); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  function dismissInstall() {
    setShowInstall(false);
    try { sessionStorage.setItem("velmora-install-dismissed-v3", "1"); } catch { /* Ignore unavailable storage. */ }
  }

  async function installApp() {
    if (!installPrompt) {
      setShowHelp(true);
      return;
    }
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      if (choice.outcome === "accepted") setShowInstall(false);
    } catch (error) {
      console.error("Velmora installation prompt failed:", error);
      setInstallPrompt(null);
      setShowHelp(true);
    }
  }

  const canShowInstallDialog = true;
  const actionLabel = platform === "ios" ? "Add Velmora to Home Screen" : installPrompt ? "Install Velmora" : platform === "android" ? "Install Velmora" : "How to install Velmora";

  return <>
    {showLaunch && <div className="pwa-launch" role="status" aria-label="Welcome to Velmora"><div className="pwa-launch-inner"><div className="pwa-launch-mark">velmora<span>.</span></div><div className="pwa-launch-line" /><div className="pwa-launch-caption">Discover more. Live better.</div></div></div>}
    {showInstall && canShowInstallDialog && <div className="pwa-install-backdrop" role="presentation">
      <section className="pwa-install-dialog" role="dialog" aria-modal="true" aria-labelledby="pwa-install-title">
        <button className="pwa-install-close" onClick={dismissInstall} aria-label="Close installation prompt"><X size={19}/></button>
        <div className="pwa-install-icon" aria-hidden="true"><span>v<span>.</span></span></div>
        <span className="pwa-install-kicker">SHOP WITH EASE</span>
        <h2 id="pwa-install-title">Take Velmora with you.</h2>
        <p>Install the Velmora app for a smoother, app-like shopping experience right from your home screen.</p>
        <button type="button" className="pwa-install-action" onClick={platform === "ios" || !installPrompt ? () => setShowHelp((value) => !value) : installApp} aria-expanded={showHelp}>
          {platform === "ios" ? <Smartphone size={17}/> : <Download size={17}/>}
          {showHelp ? "Hide installation steps" : actionLabel}
        </button>
        {showHelp && <div className="pwa-install-help" role="region" aria-label="Installation instructions">
          {platform === "ios" ? <>
            <span><Share size={16}/> 1. Open Velmora in <b>Safari</b> and tap the <b>Share</b> icon.</span>
            <span><PlusSquare size={16}/> 2. Tap <b>Add to Home Screen</b>, then tap <b>Add</b>.</span>
          </> : platform === "android" ? <>
            <span>1. In your browser, tap the <b>⋮ menu</b>.</span>
            <span>2. Tap <b>Install app</b> or <b>Add to Home screen</b>.</span>
            <span>3. Confirm <b>Install</b> or <b>Add</b>.</span>
          </> : <>
            <span>1. Open your browser menu (⋮ or ⋯).</span>
            <span>2. Choose <b>Install Velmora</b> or <b>Install app</b>, if shown.</span>
            <span>3. Confirm the browser installation prompt.</span>
          </>}
        </div>}
        <button type="button" className="pwa-install-later" onClick={dismissInstall}>Maybe later</button>
      </section>
    </div>}
  </>;
}
