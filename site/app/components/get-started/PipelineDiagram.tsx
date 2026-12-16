import { Fragment } from "ardo/react";

import { PIPELINE } from "~/data/steps";

import * as css from "./get-started.css";

export function PipelineDiagram() {
  return (
    <p className={css.loop} aria-label={`The local loop: ${PIPELINE.join(", then ")}`}>
      {PIPELINE.map((stage, index) => (
        <Fragment key={stage}>
          {index > 0 ? (
            <span aria-hidden="true" className={css.arrow}>
              →
            </span>
          ) : null}
          <span className={css.stage}>{stage}</span>
        </Fragment>
      ))}
      <span aria-hidden="true" className={css.arrow}>
        →
      </span>
      <span className={css.repeat}>repeat</span>
    </p>
  );
}
