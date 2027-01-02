/*
 * The home page's enhancements, ported from the approved draft (draft.js). The page reads
 * completely without them. The thread (thread.ts) runs through the whole page on a wide screen;
 * a narrow one has no margin for it, so there it only leads from stop to stop up to V and into
 * the loom. A few scenes play once where the text describes them, and nothing here runs per
 * scroll frame. Automated browsers get the still state unless the address carries ?motion, so
 * checks and screenshots see the finished page.
 *
 * The header menus and the sign-up form belong to the family frame, and the term bubbles to
 * the family's Term and Bubble; the question bubbles keep the draft's own placement beside
 * their question, which the family's bubbles do not offer.
 */

type Cleanup = () => void;

export function startMotion(): Cleanup {
  const root = document.documentElement;
  const cleanups: Cleanup[] = [];
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const search = location.search;
  const still =
    reduce || (navigator.webdriver && !/[?&]motion\b/u.test(search)) || /[?&]still\b/u.test(search);
  // The thread draws with the scroll in CSS alone. In the still state it is drawn completely.
  if (still) root.classList.add("is-still");
  cleanups.push(() => root.classList.remove("is-still", "tips"));

  cleanups.push(questionBubbles(root));
  cleanups.push(slip(reduce, still));
  cleanups.push(visitorSwitch());
  cleanups.push(tieCarriers());
  cleanups.push(hangOpeningPhoto());

  if (!still && "IntersectionObserver" in window) {
    cleanups.push(reached());
    cleanups.push(scenes());
    cleanups.push(measurements());
  }
  return () => {
    for (const cleanup of cleanups.reverse()) cleanup();
  };
}

const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T | null;
const all = <T extends Element = HTMLElement>(selector: string, scope: ParentNode = document) =>
  [...scope.querySelectorAll<T>(selector)] as T[];

function showOnly(list: HTMLElement[], match: (element: HTMLElement) => boolean) {
  for (const element of list) {
    const on = match(element);
    element.classList.toggle("is-on", on);
    if (on) element.removeAttribute("aria-hidden");
    else element.setAttribute("aria-hidden", "true");
  }
}

/*
 * The short questions open their answers beside the question, like tooltips: on hover (after
 * a moment), on keyboard focus, and on tap; a click pins one until Escape or a click elsewhere.
 * Without this script they stay click popovers.
 */
function questionBubbles(root: HTMLElement): Cleanup {
  type Trigger = HTMLButtonElement & { bubble?: HTMLElement };
  const triggers = all<Trigger>("button.askq[popovertarget]");
  if (!triggers.length || !("showPopover" in HTMLElement.prototype)) return () => {};
  const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  let open: Trigger | null = null;
  let pinned = false;
  let timerIn = 0;
  let timerOut = 0;
  let lastY = 0;
  let quiet = false;
  root.classList.add("tips");
  // Listeners on the triggers and bubbles go with this signal, and the markup is put back on
  // cleanup, so a second start (React's development double effect) finds the same page.
  const listeners = new AbortController();
  const { signal } = listeners;
  const restore: (() => void)[] = [];

  const later = () => {
    window.clearTimeout(timerOut);
    timerOut = window.setTimeout(() => {
      if (!open?.bubble || pinned) return;
      const bubble = open.bubble;
      const active = document.activeElement;
      if (
        bubble.matches(":hover") ||
        open.matches(":hover") ||
        bubble.contains(active) ||
        (active === open && open.matches(":focus-visible"))
      )
        return;
      hide(false);
    }, 200);
  };
  const hide = (refocus: boolean) => {
    if (!open?.bubble) return;
    const trigger = open;
    const bubble = open.bubble;
    open = null;
    pinned = false;
    bubble.classList.remove("is-pinned");
    trigger.setAttribute("aria-expanded", "false");
    try {
      bubble.hidePopover();
    } catch {
      // already closed
    }
    if (refocus && document.activeElement !== trigger) {
      quiet = true;
      trigger.focus();
    }
  };
  const place = (trigger: Trigger, bubble: HTMLElement) => {
    const rect = trigger.getBoundingClientRect();
    const width = root.clientWidth;
    const height = window.innerHeight;
    const margin = 10;
    const gap = 9;
    bubble.style.setProperty("--bh", `${Math.max(160, height - 2 * margin)}px`);
    const w = bubble.offsetWidth;
    const h = bubble.offsetHeight;
    let x: number;
    let y: number;
    if (rect.right + gap + w + margin <= width) {
      // beside its question
      x = rect.right + gap + 6;
      y = Math.min(Math.max(margin, rect.top - 8), height - h - margin);
    } else {
      x = Math.min(Math.max(margin, rect.left), width - w - margin);
      y = rect.bottom + gap;
      if (y + h > height - margin) {
        const above = rect.top - gap - h;
        y = above >= margin ? above : Math.max(margin, height - h - margin);
      }
    }
    bubble.style.setProperty("--bx", `${Math.round(x)}px`);
    bubble.style.setProperty("--by", `${Math.round(y)}px`);
  };
  const show = (trigger: Trigger, pin: boolean) => {
    if (open && open !== trigger) hide(false);
    const bubble = trigger.bubble;
    if (!bubble) return;
    pinned = pin;
    bubble.classList.toggle("is-pinned", pin);
    open = trigger;
    trigger.setAttribute("aria-expanded", "true");
    try {
      if (!bubble.matches(":popover-open")) bubble.showPopover();
    } catch {
      // not in the document any more
    }
    place(trigger, bubble);
    lastY = window.scrollY;
  };

  for (const trigger of triggers) {
    const bubble = byId(trigger.getAttribute("popovertarget") ?? "");
    if (!bubble) continue;
    const close = bubble.querySelector<HTMLButtonElement>(".bubble__close");
    const popover = bubble.getAttribute("popover");
    const closeTarget = close?.getAttribute("popovertarget");
    const closeFocus = close?.hasAttribute("autofocus");
    restore.push(() => {
      if (bubble.matches(":popover-open")) bubble.hidePopover();
      if (popover) bubble.setAttribute("popover", popover);
      trigger.setAttribute("popovertarget", bubble.id);
      trigger.removeAttribute("aria-controls");
      trigger.removeAttribute("aria-expanded");
      if (close && closeTarget) close.setAttribute("popovertarget", closeTarget);
      if (close && closeFocus) close.setAttribute("autofocus", "");
    });
    bubble.setAttribute("popover", "manual");
    trigger.removeAttribute("popovertarget");
    trigger.setAttribute("aria-controls", bubble.id);
    trigger.setAttribute("aria-expanded", "false");
    if (close) {
      close.removeAttribute("autofocus");
      close.removeAttribute("popovertarget");
      close.addEventListener("click", () => hide(true), { signal });
    }
    trigger.bubble = bubble;
    trigger.addEventListener(
      "click",
      (event) => {
        event.preventDefault();
        if (open === trigger && pinned) hide(true);
        else show(trigger, true);
      },
      { signal },
    );
    trigger.addEventListener(
      "focus",
      () => {
        if (quiet) {
          quiet = false;
          return;
        }
        if (trigger.matches(":focus-visible")) show(trigger, false);
      },
      { signal },
    );
    trigger.addEventListener("blur", later, { signal });
    trigger.addEventListener(
      "keydown",
      (event) => {
        if (event.key !== "Tab" || event.shiftKey || open !== trigger) return;
        const first = bubble.querySelector<HTMLElement>("a[href], button:not([hidden])");
        if (first && first.offsetParent !== null) {
          event.preventDefault();
          first.focus();
        }
      },
      { signal },
    );
    if (canHover) {
      trigger.addEventListener(
        "pointerenter",
        () => {
          window.clearTimeout(timerOut);
          window.clearTimeout(timerIn);
          timerIn = window.setTimeout(() => {
            if (open !== trigger) show(trigger, false);
          }, 120);
        },
        { signal },
      );
      trigger.addEventListener(
        "pointerleave",
        () => {
          window.clearTimeout(timerIn);
          later();
        },
        { signal },
      );
    }
    bubble.addEventListener("pointerenter", () => window.clearTimeout(timerOut), { signal });
    bubble.addEventListener("pointerleave", later, { signal });
    bubble.addEventListener("focusin", () => window.clearTimeout(timerOut), { signal });
    bubble.addEventListener("focusout", later, { signal });
    bubble.addEventListener(
      "keydown",
      (event) => {
        if (event.key !== "Tab") return;
        const focusable = all<HTMLElement>("a[href], button", bubble).filter(
          (element) => element.offsetParent !== null,
        );
        const active = document.activeElement;
        if (
          (!event.shiftKey && active === focusable.at(-1)) ||
          (event.shiftKey && active === focusable[0])
        ) {
          event.preventDefault();
          trigger.focus();
        }
      },
      { signal },
    );
    bubble.addEventListener(
      "click",
      (event) => {
        if ((event.target as Element).closest("a")) hide(false);
      },
      { signal },
    );
  }

  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Escape" && open) hide(true);
  };
  const onPointer = (event: Event) => {
    const target = event.target as Node;
    if (open?.bubble && !open.contains(target) && !open.bubble.contains(target)) hide(false);
  };
  const onScroll = () => {
    if (open && Math.abs(window.scrollY - lastY) > 24) hide(false);
  };
  const onResize = () => {
    if (open) hide(false);
  };
  document.addEventListener("keydown", onKey);
  document.addEventListener("pointerdown", onPointer, { passive: true });
  document.addEventListener("touchstart", onPointer, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize);
  return () => {
    listeners.abort();
    for (const undo of restore) undo();
    root.classList.remove("tips");
    window.clearTimeout(timerIn);
    window.clearTimeout(timerOut);
    document.removeEventListener("keydown", onKey);
    document.removeEventListener("pointerdown", onPointer);
    document.removeEventListener("touchstart", onPointer);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onResize);
  };
}

/*
 * The sentence on the opening slip walks through its six languages. The list below it keeps
 * three rows and moves along, so the slip stays as tall as it was with three. All variants sit
 * in the same grid cell, so the slip keeps the height of the tallest one.
 */
function slip(reduce: boolean, still: boolean): Cleanup {
  const sentence = byId("slip-sentence");
  const label = byId("slip-lang");
  const pause = byId<HTMLButtonElement>("slip-pause");
  const list = document.querySelector<HTMLElement>(".slip__all");
  if (!sentence || !label || !pause || !list || reduce) return () => {};

  const variants = [...sentence.children] as HTMLElement[];
  const names = [...label.children] as HTMLElement[];
  const items = [...list.children] as HTMLElement[];
  let index = 0;
  let timer = 0;

  const show = (i: number) => {
    const lang = variants[i]?.lang;
    variants.forEach((element, n) => element.classList.toggle("is-on", n === i));
    names.forEach((element, n) => element.classList.toggle("is-on", n === i));
    let at = -1;
    items.forEach((item, n) => {
      const on = item.querySelector("bdi")?.lang === lang;
      item.classList.toggle("is-on", on);
      if (on) at = n;
    });
    // the current row sits in the middle where it can
    const top = Math.max(0, Math.min(items.length - 3, at - 1));
    list.style.setProperty("--at", String(top));
    list.classList.toggle("has-above", top > 0);
    list.classList.toggle("has-below", top < items.length - 3);
  };
  const start = () => {
    timer = window.setInterval(() => {
      index = (index + 1) % variants.length;
      show(index);
    }, 2800);
    pause.textContent = "Pause";
  };
  const stop = () => {
    window.clearInterval(timer);
    timer = 0;
    pause.textContent = "Play";
  };
  const toggle = () => (timer ? stop() : start());

  pause.hidden = false;
  sentence.parentElement?.classList.add("is-run");
  show(0);
  pause.addEventListener("click", toggle);
  if (still) pause.textContent = "Play";
  else start();
  return () => {
    window.clearInterval(timer);
    pause.removeEventListener("click", toggle);
  };
}

/*
 * Stop VI: read the component as a visitor from another language, with one or three seats.
 * Every variant is already in the card; the switch only decides which one shows.
 */
function visitorSwitch(): Cleanup {
  const box = byId("switch");
  const card = byId("visitor");
  const code = byId("visitor-code");
  if (!box || !card || !code) return () => {};
  const live = byId("visitor-live");
  const headings = all<HTMLElement>("#visitor-heading span");
  const seatLines = all<HTMLElement>("#visitor-seats span");
  const buttons = all<HTMLButtonElement>("button", box);
  let lang = "de";
  let seats = "3";

  const render = () => {
    code.textContent = lang;
    showOnly(headings, (element) => element.dataset.lang === lang);
    showOnly(
      seatLines,
      (element) => element.dataset.lang === lang && element.dataset.seats === seats,
    );
    for (const button of buttons) {
      const on = button.dataset.lang
        ? button.dataset.lang === lang
        : button.dataset.seats === seats;
      button.setAttribute("aria-pressed", on ? "true" : "false");
    }
    if (live) {
      live.lang = lang;
      const heading = card.querySelector("#visitor-heading .is-on")?.textContent ?? "";
      const seatLine = card.querySelector("#visitor-seats .is-on")?.textContent ?? "";
      live.textContent = `${heading} ${seatLine}`;
    }
  };
  const onClick = (event: Event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>("button");
    if (!button) return;
    if (button.dataset.lang) lang = button.dataset.lang;
    if (button.dataset.seats) seats = button.dataset.seats;
    render();
  };
  box.addEventListener("click", onClick);
  box.hidden = false;
  return () => box.removeEventListener("click", onClick);
}

/*
 * The label at the end of a drawn stretch fills when the drawing front of the thread reaches it;
 * on a wide screen the tags and the figure along the thread are tied to it the same way.
 */
function reached(): Cleanup {
  const line = 0.58;
  const drawn = (mark: Element | null) =>
    mark !== null && getComputedStyle(mark).display !== "none";
  // on a narrow screen the thread does not lead to every stop
  const led = (stop: Element) =>
    drawn(stop.querySelector(":scope > .rail")) ||
    all(".bridge__draw", stop.previousElementSibling ?? stop).some(drawn);
  const waiting = all(".strung, .strung .tagline, .strung .pull--tied").filter(
    (place) =>
      (!place.matches(".strung") || led(place)) &&
      place.getBoundingClientRect().top > window.innerHeight * line,
  );
  const reach = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove("awaits-yarn");
        reach.unobserve(entry.target);
      }
    },
    // The same line the drawing front of the thread follows; everything above it counts, so a
    // jump down the page leaves nothing waiting behind it.
    { rootMargin: `999999px 0px ${Math.round(line * 100) - 100}% 0px` },
  );
  for (const place of waiting) {
    place.classList.add("awaits-yarn");
    reach.observe(place);
  }
  return () => {
    reach.disconnect();
    for (const place of waiting) place.classList.remove("awaits-yarn");
  };
}

/*
 * The scenes play once, each where the text says what happens: the sentence is written into the
 * catalog (II), its translation replaces the empty line (III), it shrinks to its ID (IV), on a
 * narrow screen the warps are drawn into the loom (VII), and the close. What already stands in
 * the window is never emptied again. After the last animation the classes go, so the page is
 * the one without script.
 */
function scenes(): Cleanup {
  const armed = all(".scene").filter(
    (scene) => scene.getBoundingClientRect().top > window.innerHeight,
  );
  const rest = (scene: Element) => scene.classList.remove("is-armed", "is-playing");
  const seen = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        seen.unobserve(target);
        target.classList.add("is-playing");
        const running = target.getAnimations({ subtree: true }).map(({ finished }) => finished);
        void Promise.allSettled(running).then(() => rest(target));
      }
    },
    { rootMargin: "0px 0px -14% 0px", threshold: 0.4 },
  );
  for (const scene of armed) {
    scene.classList.add("is-armed");
    seen.observe(scene);
  }
  return () => {
    seen.disconnect();
    armed.forEach(rest);
  };
}

/* The measurements move once, when they come into view. */
function measurements(): Cleanup {
  const race = document.querySelector<HTMLElement>(".race");
  const live = byId("race-live");
  const again = byId<HTMLButtonElement>("race-again");
  const run = () => {
    if (!race) return;
    race.classList.remove("is-running");
    // restart the keyframes
    void race.offsetWidth;
    race.classList.add("is-running");
  };
  if (race) {
    race.classList.add("is-armed");
    if (live && again) {
      live.hidden = false;
      again.addEventListener("click", run);
    }
  }
  const pies = all(".pie");
  for (const pie of pies) pie.classList.add("is-armed");
  const seen = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        seen.unobserve(entry.target);
        if (entry.target === race) run();
        else entry.target.classList.add("is-in");
      }
    },
    { threshold: 0.45 },
  );
  if (race) seen.observe(race);
  for (const pie of pies) seen.observe(pie);
  return () => {
    seen.disconnect();
    again?.removeEventListener("click", run);
  };
}

/*
 * VIII: the two lower object labels sit in the flow and move down when the side labels grow.
 * Their connectors are tied to wherever the labels land, so no line ends in the air.
 */
function tieCarriers(): Cleanup {
  const box = document.querySelector<HTMLElement>(".carriers");
  const svg = box?.querySelector<SVGSVGElement>(".carriers__lines");
  if (!box || !svg) return () => {};
  const paths = [...svg.querySelectorAll("path")];
  const cards = all<HTMLElement>(".carrier", box);
  const base = paths.map((path) => path.getAttribute("d") ?? "");
  const tie = () => {
    const unit = box.clientWidth / 100;
    if (!unit || getComputedStyle(svg).display === "none") return;
    for (const i of [1, 2]) {
      const match = /^M([\d.]+),([\d.]+)\s*(.*)$/u.exec(base[i] ?? "");
      const card = cards[i];
      const path = paths[i];
      if (!match || !card || !path) continue;
      const top = card.offsetTop / unit + 0.6;
      path.setAttribute(
        "d",
        top > Number(match[2])
          ? `M${match[1]},${top.toFixed(2)} L${match[1]},${match[2]} ${match[3]}`
          : (base[i] ?? ""),
      );
    }
  };
  tie();
  const observer = new ResizeObserver(tie);
  observer.observe(box);
  return () => observer.disconnect();
}

/*
 * The opening photograph hangs level with the capitals of the headline's first line. The
 * stylesheet assumes a one-line eyebrow; this follows the headline wherever a wrap puts it.
 */
function hangOpeningPhoto(): Cleanup {
  const opening = document.querySelector<HTMLElement>(".opening");
  const heading = opening?.querySelector("h1");
  const text = opening?.querySelector(".opening__text");
  if (!opening || !heading || !text) return () => {};
  const wide = window.matchMedia("(min-width: 60em)");
  let active = true;
  const hang = () => {
    if (!active) return;
    if (!wide.matches) {
      opening.style.removeProperty("--photo-top");
      return;
    }
    const top = heading.getBoundingClientRect().top - opening.getBoundingClientRect().top;
    const size = Number.parseFloat(getComputedStyle(heading).fontSize);
    opening.style.setProperty("--photo-top", `${(top + 0.139 * size).toFixed(1)}px`);
  };
  hang();
  void document.fonts?.ready.then(hang);
  const observer = new ResizeObserver(hang);
  observer.observe(text);
  return () => {
    active = false;
    observer.disconnect();
  };
}
