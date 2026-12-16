import { Tabs } from "@base-ui/react/tabs";
import { Sign, Signs } from "kerameikos/ui";

import { SiteLink } from "~/components/frame/links";
import { StepFlow } from "~/components/get-started/StepFlow";
import { QUICKSTART_STEPS, STACKS, type StackId } from "~/data/steps";
import { docsHref } from "~/data/links";

import * as css from "./get-started.css";

const GUIDES: Record<StackId, string> = {
  react: docsHref("first-working-translation"),
  solid: docsHref("api/vite-plugin"),
  next: docsHref("nextjs-first-run"),
};

export function StackPicker() {
  return (
    <Tabs.Root defaultValue="react">
      <Tabs.List className={css.tabs}>
        {STACKS.map((stack) => (
          <Tabs.Tab
            key={stack.id}
            value={stack.id}
            data-analytics-id={`quickstart-stack-${stack.id}`}
            className={css.tab}
          >
            {stack.label}
          </Tabs.Tab>
        ))}
      </Tabs.List>
      {STACKS.map((stack) => (
        <Tabs.Panel key={stack.id} value={stack.id} className={css.panel}>
          <StepFlow steps={QUICKSTART_STEPS[stack.id]} />
          <Signs className={css.guide}>
            <Sign href={GUIDES[stack.id]} linkAs={SiteLink}>
              Read the full {stack.label} guide
            </Sign>
          </Signs>
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}
