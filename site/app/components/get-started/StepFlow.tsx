import { Note } from "~/components/story/chapters";
import { Tablet } from "~/components/story/kit";
import type { Step } from "~/data/steps";

import * as css from "./get-started.css";

/* The numbered steps of one stack, from the install to the rendered translation. */
export function StepFlow({ steps }: { steps: Step[] }) {
  return (
    <ol className={css.steps}>
      {steps.map((step, index) => (
        <li key={step.title} className={css.stepItem}>
          <span className={css.stepNumber}>{String(index + 1).padStart(2, "0")}</span>
          <div className={css.stepBody}>
            {step.kind === "package-boundary" ? (
              <Note label="Package boundary">
                <h3 className={css.stepTitle}>{step.title}</h3>
                <p>
                  Install the scoped <code>@palamedes/*</code> packages shown above. The top-level{" "}
                  <code>palamedes</code> and <code>create-palamedes</code> names are reserved for a
                  future one-command setup and are not the entry point today.
                </p>
              </Note>
            ) : (
              <>
                <h3 className={css.stepTitle}>{step.title}</h3>
                <p>{step.body}</p>
                {step.code ? <Tablet bare file={{ name: step.title, code: step.code }} /> : null}
                {step.aside ? <p className={css.stepAside}>{step.aside}</p> : null}
              </>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
