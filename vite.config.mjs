import {defineConfig} from 'vite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const {instr, sep} = JSON.parse(readFileSync(new URL('./prompt_format.json', import.meta.url)));
const fingerprint = createHash('sha256').update(instr + '\n\nX' + sep).digest('hex').slice(0, 16);
if (fingerprint !== 'cc51d66b4c593fbe') throw new Error('Unexpected Humanizer 12B prompt format');

const proxy = {
  '/local-model': {
    target: 'http://127.0.0.1:11437',
    rewrite: path => path.slice('/local-model'.length),
  },
};

export default defineConfig({
  define: {__HUMANIZER_PROMPT__: JSON.stringify({instr, sep})},
  server: {host: '127.0.0.1', proxy},
  preview: {host: '127.0.0.1', proxy},
});
