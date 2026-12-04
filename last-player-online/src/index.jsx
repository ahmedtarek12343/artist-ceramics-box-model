import React from 'react';
import {registerRoot, Composition, Still} from 'remotion';
import {Short, DURATION} from './Short.jsx';

const FPS = 30;
const Root = () => (
  <>
    <Composition id="Short" component={Short} width={1080} height={1920} fps={FPS} durationInFrames={Math.ceil(DURATION * FPS)} defaultProps={{q: 1}} />
    <Still id="Thumb" component={Short} width={1080} height={1920} defaultProps={{q: 1, thumbT: 3.4}} />
    <Still id="Pfp" component={Short} width={1024} height={1024} defaultProps={{q: 1, brand: 'pfp'}} />
    <Still id="Banner" component={Short} width={2560} height={1440} defaultProps={{q: 1, brand: 'banner'}} />
  </>
);
registerRoot(Root);
