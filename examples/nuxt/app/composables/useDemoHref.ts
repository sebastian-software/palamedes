import { useRequestURL } from "#imports";
import { createDemoLocalePolicy } from "@palamedes/example-ui";
import { getI18n } from "@palamedes/runtime";

export function useDemoHref() {
  const locale = getI18n().locale;
  const policy = createDemoLocalePolicy(new URL(useRequestURL().href));
  return (pathname: string) => {
    const target = new URL(policy.href(locale, pathname));
    return target.pathname + target.search + target.hash;
  };
}
