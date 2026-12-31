"use client";

import { useEffect } from "react";

export function Scrollbars() {
  useEffect(() => {
    const timers = new Map<Element, ReturnType<typeof setTimeout>>();
    const onScroll = (event: Event) => {
      const element = event.target === document
        ? document.documentElement
        : event.target instanceof Element ? event.target : null;
      if (!element) return;

      const timer = timers.get(element);
      if (timer) clearTimeout(timer);
      element.setAttribute("data-scrolling", "true");
      timers.set(element, setTimeout(() => {
        element.removeAttribute("data-scrolling");
        timers.delete(element);
      }, 700));
    };

    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      document.removeEventListener("scroll", onScroll, true);
      for (const [element, timer] of timers) {
        clearTimeout(timer);
        element.removeAttribute("data-scrolling");
      }
    };
  }, []);
  return null;
}
