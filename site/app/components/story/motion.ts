import { useEffect, useState, type RefObject } from "ardo/react";

import { startThread } from "~/components/storyline/thread";

/*
 * The enhancements of the pages off the home page. Every page reads completely without them.
 * Automated browsers and readers who prefer reduced motion get the finished page at once;
 * ?motion shows the motion to an automated browser, ?still the finished page to anyone.
 */
function wantsStill(): boolean {
  const { search } = location;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
  if (/[?&]still\b/u.test(search)) return true;
  return navigator.webdriver && !/[?&]motion\b/u.test(search);
}

/** What lies on the yarn: it passes behind these. */
const COVERS = "[data-covers], [data-covers-image] img, [data-stop] > *";

/**
 * Starts the yarn and lets the things marked with `data-arrive` come in once, with a small
 * shift. Nothing that stands in the first window moves. `key` restarts both when the page's
 * layout changes.
 */
export function useStory(root: RefObject<HTMLElement | null>, key?: string) {
  useEffect(() => {
    const html = document.documentElement;
    const still = wantsStill();
    html.classList.toggle("is-still", still);
    const stopThread = startThread({ occluders: COVERS, start: "[data-thread-start]" });
    const stopArrivals = still || !root.current ? undefined : arrivals(root.current);
    return () => {
      stopArrivals?.();
      stopThread();
      html.classList.remove("is-still", "has-motion");
    };
  }, [root, key]);
}

function arrivals(root: HTMLElement): () => void {
  const moving = [...root.querySelectorAll<HTMLElement>("[data-arrive]")];
  const height = window.innerHeight;
  const middle = document.documentElement.clientWidth / 2;
  const rows = new Map<Element | null, number>();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-in");
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -7% 0px", threshold: 0.12 },
  );
  for (const element of moving) {
    const rect = element.getBoundingClientRect();
    if (rect.top < height || rect.width === 0) continue;
    if (element.dataset.arrive === "side") {
      element.style.setProperty("--mx", `${rect.left + rect.width / 2 < middle ? -18 : 18}px`);
      element.style.setProperty("--my", "0px");
    }
    const place = rows.get(element.parentElement) ?? 0;
    rows.set(element.parentElement, place + 1);
    element.style.setProperty("--md", `${Math.min(300, place * 50)}ms`);
    element.classList.add("mv");
    observer.observe(element);
  }
  document.documentElement.classList.add("has-motion");
  return () => {
    observer.disconnect();
    for (const element of moving) element.classList.remove("mv", "is-in");
  };
}

/** Whether the drawing front of the yarn has reached an element; true without script. */
export function useReached(target: RefObject<HTMLElement | null>): boolean {
  const [reached, setReached] = useState(true);
  useEffect(() => {
    const element = target.current;
    if (!element || wantsStill()) return () => {};
    const line = window.innerHeight * 0.58;
    if (element.getBoundingClientRect().top < line) return () => {};
    setReached(false);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (!entry.isIntersecting && entry.boundingClientRect.top > 0) return;
        setReached(true);
        observer.disconnect();
      },
      { rootMargin: "0px 0px -42% 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [target]);
  return reached;
}
