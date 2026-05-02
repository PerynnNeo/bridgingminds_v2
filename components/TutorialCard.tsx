"use client";

import { HelpCircle, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

type TourPage = "profile" | "translator" | "practice";

type TourStep = {
  target: string;
  title: string;
  body: string;
};

const tourSteps: Record<TourPage, TourStep[]> = {
  profile: [
    {
      target: "profile-header",
      title: "Your home base",
      body: "This confirms who is signed in and shows whether you are connected to a therapist.",
    },
    {
      target: "profile-metrics",
      title: "Progress at a glance",
      body: "These cards summarize your translator use and practice accuracy without overwhelming you.",
    },
    {
      target: "profile-trend",
      title: "Fluency trend",
      body: "As you use the translator, this chart shows how your fluency score changes over time.",
    },
    {
      target: "nav-translator",
      title: "Start translating",
      body: "Press Translator when you want real-time speech clarification and voice playback.",
    },
  ],
  translator: [
    {
      target: "translator-context",
      title: "Choose context",
      body: "Pick the conversation setting so the AI can clarify your sentence with the right tone.",
    },
    {
      target: "translator-mic",
      title: "Record speech",
      body: "Press this microphone, say what you want, then press it again to stop recording.",
    },
    {
      target: "translator-result",
      title: "Review output",
      body: "Your clarified sentence, replay audio, fluency score, and feedback controls appear here.",
    },
    {
      target: "nav-practice",
      title: "Practice words",
      body: "Move to Practice when you want focused pronunciation training.",
    },
  ],
  practice: [
    {
      target: "practice-assigned",
      title: "Assigned practice",
      body: "Therapist-assigned word or sentence lists appear here when available.",
    },
    {
      target: "practice-general",
      title: "General practice",
      body: "Choose a built-in practice set when you want to train independently.",
    },
    {
      target: "practice-listen",
      title: "Listen first",
      body: "Play the target phrase before recording so you know the rhythm and pronunciation.",
    },
    {
      target: "practice-mic",
      title: "Record attempt",
      body: "Press the microphone to record your attempt and receive a score with coaching tips.",
    },
  ],
};

export default function TutorialCard({
  page,
  autoStartKey,
  completionKey,
}: {
  page: TourPage;
  autoStartKey?: string;
  completionKey?: string;
}) {
  const steps = tourSteps[page];
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [mounted, setMounted] = useState(false);
  const step = steps[index];

  const spotlightStyle = useMemo(() => {
    if (!rect) return undefined;
    const pad = 8;
    return {
      top: rect.top - pad,
      left: rect.left - pad,
      width: rect.width + pad * 2,
      height: rect.height + pad * 2,
    };
  }, [rect]);

  const panelStyle = useMemo(() => {
    if (!rect || typeof window === "undefined") {
      return { top: 18, left: 18, width: "min(360px, calc(100vw - 36px))" };
    }
    const panelWidth = Math.min(360, window.innerWidth - 28);
    const panelHeight = 230;
    const bottomSafeArea = 112;
    const placeBelow = rect.bottom + panelHeight + bottomSafeArea < window.innerHeight;
    const rawTop = placeBelow ? rect.bottom + 18 : rect.top - 190;
    const top = Math.min(Math.max(14, rawTop), window.innerHeight - panelHeight - bottomSafeArea);
    const left = Math.min(Math.max(14, rect.left), window.innerWidth - panelWidth - 14);
    return { top, left, width: panelWidth };
  }, [rect]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || !autoStartKey) return;
    const shouldStart = localStorage.getItem(autoStartKey) === "true";
    const completed = completionKey ? localStorage.getItem(completionKey) === "true" : false;
    if (shouldStart && !completed) {
      window.setTimeout(() => {
        setIndex(0);
        setOpen(true);
      }, 350);
    }
  }, [autoStartKey, completionKey, mounted]);

  useEffect(() => {
    if (!open) return;
    let timeout: number | undefined;
    let frame: number | undefined;

    function measureTarget() {
      const element = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
      if (!element) {
        setRect(null);
        return;
      }
      setRect(element.getBoundingClientRect());
    }

    const element = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
    element?.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" });
    timeout = window.setTimeout(measureTarget, 190);

    function scheduleMeasure() {
      if (frame) window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(measureTarget);
    }

    window.addEventListener("resize", scheduleMeasure);
    window.addEventListener("scroll", scheduleMeasure, true);
    return () => {
      if (timeout) window.clearTimeout(timeout);
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", scheduleMeasure);
      window.removeEventListener("scroll", scheduleMeasure, true);
    };
  }, [open, step.target]);

  function start() {
    setIndex(0);
    setOpen(true);
  }

  function completeTour() {
    if (completionKey) localStorage.setItem(completionKey, "true");
    if (autoStartKey) localStorage.setItem(autoStartKey, "false");
    localStorage.setItem("bridgingminds:first-run", "false");
    setOpen(false);
  }

  function next() {
    if (index === steps.length - 1) {
      completeTour();
      return;
    }
    setIndex(index + 1);
  }

  const overlay = open ? (
    <div className="tour-layer" role="dialog" aria-modal="true" aria-label={`${page} guided tutorial`}>
      <div className="tour-dim" />
      {spotlightStyle ? <div className="tour-spotlight" style={spotlightStyle} /> : null}
      <section className="tour-panel" style={panelStyle}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span className="pill">{index + 1} of {steps.length}</span>
          <button className="ghost" onClick={completeTour} title="Close tutorial">
            <X size={18} />
          </button>
        </div>
        <h2 className="section-title" style={{ marginBottom: 6 }}>{step.title}</h2>
        <p className="subtitle" style={{ marginBottom: 16 }}>{step.body}</p>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <button className="ghost" onClick={() => setIndex(Math.max(0, index - 1))} disabled={index === 0}>
            Back
          </button>
          <button className="primary" onClick={next}>
            {index === steps.length - 1 ? "Done" : "Next"}
          </button>
        </div>
      </section>
    </div>
  ) : null;

  return (
    <>
      <button className="secondary" onClick={start} title="Replay guided tutorial">
        <HelpCircle size={18} />
        Help
      </button>
      {mounted && overlay ? createPortal(overlay, document.body) : null}
    </>
  );
}
