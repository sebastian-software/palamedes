import { ComparePage } from "~/components/compare/ComparePage";
import { pageMeta } from "~/lib/meta";
import { rivalBySlug } from "~/data/rivals";

const rival = rivalBySlug("tolgee");

export const handle = { layout: "bare" };

export function meta() {
  return pageMeta({
    title: rival.metaTitle,
    description: rival.metaDescription,
    path: "/compare/tolgee",
    faq: rival.faq,
  });
}

export default function CompareTolgee() {
  return <ComparePage rival={rival} />;
}
