import React from 'react';
import {registerRoot, Composition, Still} from 'remotion';
import {Short, DURATION} from './Short.jsx';

const FPS = 30;
const Root = () => (
  <>
    <Composition id="Short" component={Short} width={1080} height={1920} fps={FPS} durationInFrames={Math.ceil(DURATION * FPS)} defaultProps={{q: 1}} />
    <Still id="Thumb" component={Short} width={1080} height={1920} defaultProps={{q: 1, thumbT: 3.42}} />
  </>
);
registerRoot(Root);
