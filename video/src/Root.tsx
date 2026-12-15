import { Composition, Still } from "remotion";

import { PalamedesFilm } from "./film/PalamedesFilm";
import { FILM_DURATION } from "./film/timeline";
import { PalamedesLaunch } from "./launch/PalamedesLaunch";
import { LAUNCH_DURATION } from "./launch/timeline";
import { Poster } from "./Poster";
import { PalamedesSpace } from "./space/Space";
import { PalamedesThread } from "./thread/Film";
import { PalamedesDepth } from "./depth/Film";
import { SPACE_DURATION } from "./space/timeline";
import { FPS } from "./timeline";
import * as Chapters from "./style/Chapters";
import * as Threads from "./style/Thread";

export const VideoRoot = () => (
  <>
    <Composition
      id="PalamedesFilm"
      component={PalamedesFilm}
      durationInFrames={FILM_DURATION}
      fps={FPS}
      width={1920}
      height={1080}
    />
    <Composition
      id="PalamedesLaunch"
      component={PalamedesLaunch}
      durationInFrames={LAUNCH_DURATION}
      fps={FPS}
      width={1920}
      height={1080}
    />
    <Composition
      id="PalamedesSpace"
      component={PalamedesSpace}
      defaultProps={{ look: "plain" as const }}
      durationInFrames={SPACE_DURATION}
      fps={FPS}
      width={1920}
      height={1080}
    />
    <Composition
      id="PalamedesDepth"
      component={PalamedesDepth}
      defaultProps={{ script: false }}
      durationInFrames={SPACE_DURATION}
      fps={FPS}
      width={1920}
      height={1080}
    />
    <Composition
      id="PalamedesThread"
      component={PalamedesThread}
      defaultProps={{ script: false }}
      durationInFrames={SPACE_DURATION}
      fps={FPS}
      width={1920}
      height={1080}
    />
    {Object.entries({ ...Threads, ...Chapters })
      .filter(([id]) => id !== "Beam")
      .map(([id, component]) => (
        <Still key={id} id={id} component={component as React.FC} width={1920} height={1080} />
      ))}
    <Still id="PalamedesPoster" component={Poster} width={1920} height={1080} />
  </>
);
