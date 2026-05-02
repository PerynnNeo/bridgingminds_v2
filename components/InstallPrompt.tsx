"use client";

import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import { haptic } from "@/lib/haptics";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export default function InstallPrompt() {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [standalone, setStandalone] = useState(false);

  useEffect(() => {
    setStandalone(window.matchMedia("(display-mode: standalone)").matches || Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone));

    function onBeforeInstallPrompt(event: Event) {
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
    }

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
  }, []);

  async function install() {
    if (!promptEvent) return;
    haptic(12);
    await promptEvent.prompt();
    await promptEvent.userChoice;
    setPromptEvent(null);
  }

  if (standalone) {
    return (
      <section className="card">
        <h2 className="section-title" style={{ marginTop: 0 }}>Installed app</h2>
        <p className="subtitle" style={{ marginBottom: 0 }}>BridgingMinds is running in app mode on this device.</p>
      </section>
    );
  }

  return (
    <section className="card">
      <h2 className="section-title" style={{ marginTop: 0 }}>Install BridgingMinds</h2>
      <p className="subtitle">Add BridgingMinds to your home screen for a focused mobile app experience.</p>
      {promptEvent ? (
        <button className="primary" onClick={install}>
          <Download size={17} />
          Install app
        </button>
      ) : (
        <p className="subtitle" style={{ marginBottom: 0 }}>Use your browser menu and choose Add to Home Screen or Install App.</p>
      )}
    </section>
  );
}
