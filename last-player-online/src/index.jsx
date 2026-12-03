import React from 'react';
import {registerRoot, Composition} from 'remotion';
import {Short, DURATION} from './Short.jsx';

const FPS = 30;
const Root = () => (
  <Composition id="Short" component={Short} width={1080} height={1920} fps={FPS} durationInFrames={Math.ceil(DURATION * FPS)} defaultProps={{q: 1}} />
);
registerRoot(Root);
