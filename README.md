# ClearDraft v2

ClearDraft is a local React editor for rewriting and reviewing text with Humanizer 12B. The rewrite studio shows your original and revised drafts side by side, with word counts, highlighted edits and a collapsible history sidebar. Choose light, dark or system mode.

## What's new in v2

1. **Lock exact wording.** Select a name, quote or technical term in the original and click **Lock selection** before rewriting. This protects the wording while the surrounding text can change.
2. **Compare variations.** Choose one to three versions and click **Rewrite**. The model generates them one at a time. Watch progress, stop generation or switch between completed versions.
3. **Review individual edits.** Use **Show changes** to see additions and deletions. Accept or reject each suggestion independently for each version. Turn off highlighting to read the result, then click **Copy**.
4. **Check meaning.** Meaning review flags possible changes to numbers, quotes, acronyms, qualifiers, negation and intent. These checks use rules and can miss changes in meaning. Review important claims against the original.
5. **Reopen recent work.** The sidebar keeps up to 30 rewrites, including variations and review decisions. Open a previous draft or delete individual entries.

## Privacy and storage

Generation runs through llama.cpp on your device. After setup, rewriting works offline. History is saved in this browser's local storage for the address you use. Anyone with access to the same browser profile can read it. Clearing site data removes the history.

## Run locally

You need Node.js 22+, Git, and a recent [llama.cpp](https://github.com/ggml-org/llama.cpp) build with Gemma 4 support. Allow about 10 GB of disk space for the Q6_K weights and aim for at least 16 GB of RAM. The model and npm dependencies are downloaded separately.

Clone the repository, then install the dependencies and download the weights:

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

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). When the header shows **Humanizer 12B · Local**, paste a draft and click **Rewrite**. Keep both terminals running while you use the editor. Review the result for meaning changes.

The separately licensed weights and the bundled completion prompt come from the [Humanizer GGUF release](https://huggingface.co/jialinyyzz/humanizer-GGUF), published under Apache 2.0.
