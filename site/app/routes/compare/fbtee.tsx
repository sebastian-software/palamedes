import { ComparePage } from "~/components/compare/ComparePage";
import { pageMeta } from "~/lib/meta";
import { rivalBySlug } from "~/data/rivals";

const rival = rivalBySlug("fbtee");

export const handle = { layout: "bare" };

export function meta() {
  return pageMeta({
    title: rival.metaTitle,
    description: rival.metaDescription,
    path: "/compare/fbtee",
    faq: rival.faq,
  });
}

export default function CompareFbtee() {
  return <ComparePage rival={rival} />;
}
