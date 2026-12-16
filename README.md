# ClearDraft

ClearDraft is a React writing editor with side-by-side change highlighting and light, dark, and system themes. It uses Humanizer 12B through a local llama.cpp server. Drafts are sent to a loopback address on your device.

## Run locally

You need Node.js 22+, Git, and a recent [llama.cpp](https://github.com/ggml-org/llama.cpp) build with Gemma 4 support. Allow about 10 GB of disk space for the Q6_K weights and aim for at least 16 GB of RAM. The model and npm dependencies are downloaded separately.

Clone the private repo with a GitHub account that has access, then install the dependencies and download the weights:

```sh
git clone https://github.com/alihamzaazhar/cleardraft.git
cd cleardraft
npm ci
mkdir -p models
curl -fL -C - \
  https://huggingface.co/jialinyyzz/humanizer-GGUF/resolve/main/humanizer-12b-Q6_K.gguf \
  -o models/humanizer-12b-Q6_K.gguf
```

Start the model in one terminal. On macOS with Ollama installed in Applications, run `zsh start-humanizer.sh` to use its bundled server. Otherwise, use your installed llama.cpp binary from the repository directory:

```sh
llama-server --model models/humanizer-12b-Q6_K.gguf --alias humanizer-12b --host 127.0.0.1 --port 11437 --no-webui -c 4096 -np 1
```

If GPU initialization fails, append `--device none -ngl 0 --fit off --no-op-offload` for CPU mode. On Windows, use `llama-server.exe` and download with `curl.exe`.

In a second terminal, from the repository directory:

```sh
npm exec vite -- --strictPort
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). When the header shows **Humanizer 12B · Local**, paste a draft and click **Refine with Humanizer 12B**. Keep both terminals running while you use the editor. Review the result for meaning changes.

The separately licensed weights and the bundled completion prompt come from the [Humanizer GGUF release](https://huggingface.co/jialinyyzz/humanizer-GGUF), published under Apache 2.0.
