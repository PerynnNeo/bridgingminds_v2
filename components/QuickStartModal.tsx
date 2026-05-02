"use client";

import { Dumbbell, Languages, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function QuickStartModal() {
  const router = useRouter();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const firstRun = localStorage.getItem("bridgingminds:first-run") === "true";
    const dismissedToday = localStorage.getItem("bridgingminds:quick-start") === new Date().toDateString();
    setVisible(!firstRun && !dismissedToday);
  }, []);

  function close() {
    localStorage.setItem("bridgingminds:first-run", "false");
    localStorage.setItem("bridgingminds:quick-start", new Date().toDateString());
    setVisible(false);
  }

  function go(path: string) {
    close();
    router.push(path);
  }

  if (!visible) return null;

  return (
    <div className="modal-backdrop">
      <section className="modal">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2 className="section-title" style={{ margin: 0 }}>What would you like to start with today?</h2>
          <button className="ghost" onClick={close} title="Close">
            <X size={18} />
          </button>
        </div>
        <div className="grid two" style={{ marginTop: 18 }}>
          <button className="secondary" style={{ minHeight: 92 }} onClick={() => go("/translator")}>
            <Languages size={24} />
            Translator
          </button>
          <button className="secondary" style={{ minHeight: 92 }} onClick={() => go("/practice")}>
            <Dumbbell size={24} />
            Word Practice
          </button>
        </div>
      </section>
    </div>
  );
}
