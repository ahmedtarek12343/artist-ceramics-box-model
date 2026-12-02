#!/usr/bin/env bash
# One-time setup for the Histroic comic Shorts pipeline (run from the project folder).
#   bash scripts/setup.sh            -> node packages, python packages, speech-timing model
#   bash scripts/setup.sh --rhubarb  -> also Rhubarb Lip Sync (Linux build) for lip-syncing spoken lines
#   bash scripts/setup.sh --tts      -> also the offline Kokoro voice, for draft voiceovers (scripts/make_vo.py)
set -e
command -v ffmpeg >/dev/null || { echo "ffmpeg is missing: install it first (apt-get install -y ffmpeg / brew install ffmpeg)"; exit 1; }
[ -d node_modules ] || npm install --no-audit --no-fund
PY=${PYTHON:-python3}
$PY -m pip install -q numpy scipy soundfile sherpa-onnx pillow 2>/dev/null || $PY -m pip install -q --break-system-packages numpy scipy soundfile sherpa-onnx pillow
M=${HISTROIC_MODELS:-$HOME/models}; mkdir -p "$M"
ASR=sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8
if [ ! -f "$M/$ASR/encoder.int8.onnx" ]; then
  echo "downloading the speech-timing model (~460 MB)..."
  (cd "$M" && curl -sSL -O "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/$ASR.tar.bz2" && tar xjf "$ASR.tar.bz2" && rm -f "$ASR.tar.bz2") \
    || echo "WARNING: could not download the speech model. use_vo.py will only estimate the timing."
fi
for arg in "$@"; do
  case "$arg" in
    --tts)
      if [ ! -f "$M/kokoro-multi-lang-v1_0/model.onnx" ]; then
        echo "downloading the Kokoro voice (~330 MB)..."
        (cd "$M" && curl -sSL -o k.tar.bz2 https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_0.tar.bz2 && tar xjf k.tar.bz2 && rm -f k.tar.bz2)
      fi ;;
    --rhubarb)
      if ! command -v rhubarb >/dev/null && [ ! -x "$M/Rhubarb-Lip-Sync-1.14.0-Linux/rhubarb" ]; then
        echo "downloading Rhubarb Lip Sync..."
        (cd "$M" && curl -sSL -o rh.zip https://github.com/DanielSWolf/rhubarb-lip-sync/releases/download/v1.14.0/Rhubarb-Lip-Sync-1.14.0-Linux.zip && unzip -q -o rh.zip && rm -f rh.zip)
      fi
      echo "add Rhubarb to your PATH:  export PATH=\$PATH:$M/Rhubarb-Lip-Sync-1.14.0-Linux" ;;
  esac
done
$PY -c "import numpy, scipy, soundfile, sherpa_onnx; print('python packages ok')"
[ -f "$M/$ASR/encoder.int8.onnx" ] && echo "speech-timing model ok: $M/$ASR"
echo "setup done"
