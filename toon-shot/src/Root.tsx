import React from 'react';
import {Composition} from 'remotion';
import {Shot} from './Shot';
import timing from './timing.json';
export const Root: React.FC = () => <Composition id="Shot" component={Shot} width={1080} height={1920} fps={24} durationInFrames={Math.round(timing.dur * 24)} />;
