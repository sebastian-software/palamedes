/* The cases where the answer is "use something else", stated plainly. */
export const NOT_FOR_YOU = [
  {
    case: "You build with Angular",
    answer:
      "There is no Angular adapter here. Ten frameworks have packages and live demos, from Next.js and Remix to Nuxt and SvelteKit; the framework guides describe the setup for each host.",
  },
  {
    case: "You ship React Native",
    answer:
      "There is no React Native adapter here. fbtee has an explicit Expo path, while Lingui and i18next also support React Native today.",
  },
  {
    case: "You require no browser i18n runtime",
    answer:
      "Palamedes uses a runtime when translated components execute in the browser. If your architecture requires zero client i18n JavaScript, keep translation on the server or choose a compilation model that removes the runtime entirely.",
  },
  {
    case: "You want the i18n library to own routing",
    answer:
      "next-intl owns routing, navigation middleware, and wrapped Link components as core product. Palamedes leaves routing, navigation, and redirects to your framework's router on purpose — with an opt-in, zero-overhead route segment and MDX slug manifest layer (@palamedes/core/routes and palamedes:routes) that plugs into native router hooks when you want localized URLs.",
  },
];
