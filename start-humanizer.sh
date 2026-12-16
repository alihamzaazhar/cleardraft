#!/bin/zsh
set -eu
cd -- "${0:A:h}"
weights=${CLEARDRAFT_MODEL:-models/humanizer-12b-Q6_K.gguf}
if [[ ! -f "$weights" && -z "${CLEARDRAFT_MODEL:-}" ]]; then
  weights=../humanizer-model/humanizer-12b-Q6_K.gguf
fi
if [[ ! -f "$weights" ]] || [[ $(stat -f %z "$weights") != 10029799584 ]]; then
  print -u2 'The Humanizer 12B weights are missing or still downloading.'
  exit 1
fi
server=${LLAMA_SERVER:-/Applications/Ollama.app/Contents/Resources/llama-server}
exec "$server" \
  --model "$weights" --alias humanizer-12b --host 127.0.0.1 --port 11437 \
  --no-webui --device none -ngl 0 --fit off --no-op-offload -c 4096 -np 1
