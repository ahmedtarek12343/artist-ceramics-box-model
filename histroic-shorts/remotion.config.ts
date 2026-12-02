import { Config } from "@remotion/cli/config";

// three.js needs a GL backend in headless Chrome. "angle" works on desktop GPUs;
// on a machine without a GPU pass --gl=swangle on the command line.
Config.setChromiumOpenGlRenderer("angle");
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(92);
Config.setConcurrency(2);
