"use client";

import { useEffect, useRef, type ReactNode } from "react";

// Der Effekt läuft nur beim ersten Erscheinen. Die Karte selbst bleibt passiv.
export function startEinblendung(el: HTMLElement) {
  function show() { el.dataset.ahsDots = "visible"; }
  if (window.matchMedia("(min-width: 768px), (prefers-reduced-motion: reduce)").matches ||
      !("IntersectionObserver" in window)) {
    show();
    return;
  }
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      show();
      observer.disconnect();
    }
  }, { threshold: 0.15 });
  observer.observe(el);
  return () => observer.disconnect();
}

export function KartenAnimation({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (box.current) return startEinblendung(box.current);
  }, []);
  return (
    <div ref={box} data-ahs-dots="waiting"
      style={{containerType:"inline-size",pointerEvents:"none",userSelect:"none"}}>
      {children}
    </div>
  );
}
