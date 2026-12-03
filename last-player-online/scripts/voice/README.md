# Narration

`vo_gen.py <speaker id> <base speed> <name>` generates the narration with Supertonic 3 (run through sherpa-onnx),
checks every word with a speech recogniser (Parakeet TDT), fits each sentence to the existing scene timing and
writes `<name>.wav` plus `<name>.json` (sentence and word times). The current narration is speaker 5.

Models (download and unpack next to each other, then set the paths at the top of `engines.py`):

- https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2
- https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8.tar.bz2

Python packages: `sherpa-onnx`, `soundfile`, `numpy`; `ffmpeg` on the path.
The result goes to `public/voiceover.wav` and `src/sentence_times.json`; then run `scripts/audio.py`.
