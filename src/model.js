const MODEL_URL = '/local-model';
export const LOCAL_MODEL = 'Humanizer 12B';

export async function checkLocalModel() {
  const response = await fetch(`${MODEL_URL}/v1/models`);
  if (!response.ok) throw new Error('The local model server is unavailable');
  return (await response.json()).data?.some(model => model.id === 'humanizer-12b');
}

export async function rewriteWithLocalModel(draft, onText, signal) {
  const {instr, sep} = __HUMANIZER_PROMPT__;
  const response = await fetch(`${MODEL_URL}/v1/completions`, {
    method: 'POST', signal,
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      model: 'humanizer-12b',
      prompt: instr + '\n\n' + draft.trim() + sep,
      stream: true, max_tokens: 2048, temperature: 1, top_p: 0.95,
      top_k: 0, min_p: 0, repeat_penalty: 1,
    }),
  });
  if (!response.ok || !response.body) throw new Error('Local generation is unavailable');
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = '', result = '', finished = false;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      const lines = (pending + value).split('\n');
      pending = lines.pop();
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') { finished = true; continue; }
        const event = JSON.parse(payload);
        if (event.error) throw new Error(event.error.message || 'Local generation failed');
        const choice = event.choices?.[0];
        if (choice?.finish_reason === 'length') throw new Error('Rewrite reached the token limit. Try a shorter draft');
        if (choice?.text) {
          result += choice.text;
          onText(result);
        }
      }
    }
  } finally {
    await reader.cancel();
  }
  if (!finished || !result.trim()) throw new Error('The local rewrite was incomplete');
  return result.trim();
}
