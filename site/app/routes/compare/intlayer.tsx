import { ComparePage } from "~/components/compare/ComparePage";
import { pageMeta } from "~/lib/meta";
import { rivalBySlug } from "~/data/rivals";

const rival = rivalBySlug("intlayer");

export const handle = { layout: "bare" };

export function meta() {
  return pageMeta({
    title: rival.metaTitle,
    description: rival.metaDescription,
    path: "/compare/intlayer",
    faq: rival.faq,
  });
}

export default function CompareIntlayer() {
  return <ComparePage rival={rival} />;
}
