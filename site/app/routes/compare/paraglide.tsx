import { ComparePage } from "~/components/compare/ComparePage";
import { pageMeta } from "~/lib/meta";
import { rivalBySlug } from "~/data/rivals";

const rival = rivalBySlug("paraglide");

export const handle = { layout: "bare" };

export function meta() {
  return pageMeta({
    title: rival.metaTitle,
    description: rival.metaDescription,
    path: "/compare/paraglide",
    faq: rival.faq,
  });
}

export default function CompareParaglide() {
  return <ComparePage rival={rival} />;
}
