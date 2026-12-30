import React from 'react';
import {Composition} from 'remotion';
import {Shot} from './Shot';
import {Move} from './Move';
import {Faces, facesDur} from './Faces';
import {Thief} from './Thief';
import {Short} from './Short';
import {Pebble, pebbleDur} from './Pebble';
import {Avatar, Banner} from './Brand';
import {Cast, castFrames} from './Cast';
import sh from './short.json';
import td from './thief.json';
import timing from './timing.json';
import mv from './move.json';
const size = {width: 1080, height: 1920, fps: 24};
export const Root: React.FC = () => (
  <>
    <Composition id="Shot" component={Shot} {...size} durationInFrames={Math.round(timing.dur * 24)} />
    <Composition id="Move" component={Move} {...size} durationInFrames={Math.round(mv.dur * 24)} />
    <Composition id="Faces" component={Faces} {...size} durationInFrames={Math.round(facesDur * 24)} />
    <Composition id="Thief" component={Thief} {...size} durationInFrames={Math.round(td.dur * 24)} />
    <Composition id="Short" component={Short} {...size} durationInFrames={Math.round(sh.dur * 24)} />
    <Composition id="Pebble" component={Pebble} {...size} durationInFrames={Math.round(pebbleDur * 24)} />
    <Composition id="Cast" component={Cast} width={900} height={1000} fps={24} durationInFrames={castFrames} />
    <Composition id="Avatar" component={Avatar} width={1080} height={1080} fps={24} durationInFrames={1} />
    <Composition id="Banner" component={Banner} width={1640} height={924} fps={24} durationInFrames={2} />
  </>
);
