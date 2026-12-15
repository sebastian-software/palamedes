import { ROWS } from "../scenes/Wiring";

/** The libraries the voice names, then the frameworks around them. */
export const FRAMEWORKS = [...(ROWS[0]?.[0]?.marks ?? []), ...(ROWS[1]?.[0]?.marks ?? [])].map(
  ({ asset, name, w, h }) => ({ asset, name, w, h }),
);

/** The kind of code a key-based setup asks an agent for. A dramatization, like the film's. */
export const GLUE = [
  {
    name: "loader.ts",
    added: 52,
    code: `const catalogs = {
  en: () => import("./en.json"),
  de: () => import("./de.json"),
  fr: () => import("./fr.json"),
}

export async function load(locale) {`,
  },
  {
    name: "middleware.ts",
    added: 44,
    code: `export function middleware(request) {
  const locale =
    request.cookies.get("locale") ??
    negotiate(request.headers)

  if (!locales.includes(locale)) {`,
  },
  {
    name: "provider.tsx",
    added: 38,
    code: `export function I18nProvider({
  locale, children,
}) {
  const [messages, setMessages] =
    useState(null)

  useEffect(() => {`,
  },
  {
    name: "config.ts",
    added: 19,
    code: `export const locales =
  ["en", "de", "fr"]
export const defaultLocale = "en"
export const keySeparator = "."
export const fallback = {`,
  },
] as const;

const json = (
  title: string,
  checkin: string,
  total: string,
  book: string,
) => `"booking.title": "${title}",
"booking.checkin_lbl": "${checkin}",
"total_v2": "${total}",
"cta.book": "${book}"`;
export const LOCALES = [
  { name: "en.json", code: json("Your trip", "Check-in", "Total", "Book") },
  { name: "de.json", code: json("Deine Reise", "Anreise", "Gesamt", "Buchen") },
  { name: "fr.json", code: json("Votre voyage", "Arrivée", "Total", "Réserver") },
] as const;
export const KEYS = [
  "booking.title",
  "booking.checkin_lbl",
  "total_v2",
  "cta.book",
  "booking.guests_lbl",
  "trip_card.total2",
  "checkout.cta_v2",
  "buttons.bookNow",
] as const;
