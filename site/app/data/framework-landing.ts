export interface FrameworkLandingLink {
  label: string;
  href: string;
}

export interface FrameworkLandingPoint {
  title: string;
  body: string;
}

export interface FrameworkLandingFact {
  label: string;
  value: string;
  note: string;
}

export interface FrameworkLandingFaq {
  q: string;
  a: string;
}

export interface FrameworkLandingFile {
  name: string;
  /** What the reader looks at: "what you write". */
  about?: string;
  code: string;
  /** The message in the code, set off from the rest. */
  mark?: string;
}

/** One place the framework's thread passes on the page. */
export interface FrameworkStop {
  /** The carved name on the label: "Component", "Build", "Request". */
  place: string;
  /** Index into `approach.points`: what the integration does here. */
  point: number;
  /** Index into `problem.points`: what has to hold at this place. */
  holds: number;
  /** What the place shows: a file of `code.source` by its name, or the catalog entry. */
  show?: string;
}

/** What the rebuilt page needs on top of the landing data. */
export interface FrameworkStory {
  /** The part of `headline` that is set as the inscription; the rest follows in the voice face. */
  carved: string;
  /** Hand-over from the opening into the page. */
  follow: string;
  stops: FrameworkStop[];
  /** The message in the code, set off on the tablets. */
  mark?: string;
  /** What a visitor sees at the end of it: the German entry of `catalog`. */
  visitor: { lang: string; line: string; about: string };
  /** The catalog entry behind it, as it stands in the demo's checked catalog or the guide. */
  catalog: FrameworkLandingFile;
  /** Commands and configuration up to the first translated line, as the linked guide gives them. */
  install: string[];
  config: FrameworkLandingFile;
  guide: FrameworkLandingLink;
}

/** The value of `FrameworkStop.show` that puts the catalog entry at a place. */
export const SHOW_CATALOG = "catalog";

const FILE_HEADER = /^(?:\/\/|<!--)\s*([\w@./[\]+-]+\.[a-z]+)(?:\s+—\s+(.*?))?\s*(?:-->)?$/u;

/**
 * The files of a page's code sample. The sample marks each file with a comment line that names
 * it ("// next.config.ts", "<!-- src/TicketPanel.svelte -->"); text before the first such line
 * belongs to the file the sample's label names.
 */
export function codeFiles(code: FrameworkLanding["code"], mark?: string): FrameworkLandingFile[] {
  const files: FrameworkLandingFile[] = [];
  let current: FrameworkLandingFile | undefined;
  for (const line of code.source.split("\n")) {
    const header = FILE_HEADER.exec(line);
    if (header?.[1]) {
      current = { name: header[1], about: header[2], code: "", mark };
      files.push(current);
      continue;
    }
    if (!current) {
      if (!line.trim()) continue;
      current = { name: code.label, code: "", mark };
      files.push(current);
    }
    current.code += `${line}\n`;
  }
  return files
    .map((file) => ({ ...file, code: file.code.replace(/^\n+|\s+$/gu, "") }))
    .filter((file) => file.code);
}

export interface FrameworkLanding {
  /** Present on pages rebuilt on the story template. */
  story?: FrameworkStory;
  name: string;
  path: string;
  eyebrow: string;
  metaTitle: string;
  metaDescription: string;
  headline: string;
  lede: string;
  primary: FrameworkLandingLink;
  secondary: FrameworkLandingLink;
  facts: FrameworkLandingFact[];
  problem: {
    title: string;
    lede: string;
    points: string[];
  };
  approach: {
    title: string;
    lede: string;
    points: FrameworkLandingPoint[];
  };
  code: {
    label: string;
    caption: string;
    source: string;
    note: string;
  };
  strategies: {
    lede: string;
    matrixSlug?: string;
  };
  proof: {
    title: string;
    lede: string;
    facts: FrameworkLandingFact[];
  };
  boundary: {
    title: string;
    body: string;
    link?: FrameworkLandingLink;
  };
  faq: FrameworkLandingFaq[];
  related: FrameworkLandingLink[];
  finalCta: {
    headline: string;
    primary: FrameworkLandingLink;
    secondary: FrameworkLandingLink;
  };
}

const FRAMEWORK_LANDING_PATHS: Record<string, string> = {
  nextjs: "/frameworks/nextjs",
  tanstack: "/frameworks/tanstack-start",
  solid: "/frameworks/solid",
  waku: "/frameworks/waku",
  "react-router": "/frameworks/react-router",
  remix: "/frameworks/remix-v3",
  vite: "/frameworks/vite",
  vue: "/frameworks/vue",
  nuxt: "/frameworks/nuxt",
  svelte: "/frameworks/svelte",
  sveltekit: "/frameworks/sveltekit",
};

export function frameworkLandingHref(slug: string): string {
  const href = FRAMEWORK_LANDING_PATHS[slug];
  if (!href) {
    throw new Error(`No framework landing page for ${slug}`);
  }
  return href;
}
