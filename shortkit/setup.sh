#!/bin/bash
# One-time setup of the ShortKit in a fresh cloud session (~5-10 min). Safe to run again.
#   1. node deps for the engine (Remotion 4.0.380, three 0.178, R3F 9, postprocessing 6)
#   2. Python 3.11 venv ~/cbenv: Chatterbox TTS 0.1.7 (+ Turbo), faster-whisper, the emotion classifier deps
#   3. scipy for the system python (audio mix + captions)
#   4. checks: Chromium for rendering, Inter ExtraBold font for captions, Hugging Face reachability
set -e
KIT=$(cd "$(dirname "$0")" && pwd)
echo "== 1. engine node modules"
cd $KIT/engine && [ -d node_modules/remotion ] || npm install --silent
echo "== 2. voice venv (~/cbenv)"
if [ ! -x ~/cbenv/bin/python ]; then
  uv venv -q -p python3.11 ~/cbenv
  uv pip install -q -p ~/cbenv/bin/python "numpy>=1.24,<1.26" librosa==0.11.0 s3tokenizer torch==2.6.0 torchaudio==2.6.0 transformers==5.2.0 diffusers==0.29.0 \
    resemble-perth==1.0.1 conformer==0.3.2 safetensors==0.5.3 soundfile pyloudnorm omegaconf "setuptools<81" faster-whisper
  pip download -q chatterbox-tts==0.1.7 --no-deps -d /tmp/cbwheel && uv pip install -q -p ~/cbenv/bin/python --no-deps /tmp/cbwheel/chatterbox_tts-0.1.7-py3-none-any.whl
fi
~/cbenv/bin/python -c "import chatterbox.tts_turbo, faster_whisper; print('voice venv ok')"
echo "== 3. system python: scipy + pillow"
python3 -c "import scipy, PIL" 2>/dev/null || pip install -q scipy pillow
echo "== 4. checks"
CH=${CHROME:-/opt/pw-browsers/chromium-1243/chrome-linux64/chrome}; [ -x "$CH" ] && echo "chromium ok: $CH" || echo "!! set CHROME=<path to chrome> (render_chunks.mjs / stills.mjs)"
fc-list | grep -q "Inter.*ExtraBold" && echo "font ok: Inter ExtraBold" || echo "!! install the Inter font (captions use Inter ExtraBold)"
curl -s -o /dev/null -w "huggingface: %{http_code}\n" -m 15 https://huggingface.co/ResembleAI/chatterbox-turbo/resolve/main/README.md || true
echo "   models download on first use (~4 GB). Needed hosts: huggingface.co cdn-lfs.hf.co cdn-lfs-us-1.hf.co cas-bridge.xethub.hf.co cas-server.xethub.hf.co us.aws.cdn.hf.co"
echo "== done. Next: docs/WORKFLOW.md"
