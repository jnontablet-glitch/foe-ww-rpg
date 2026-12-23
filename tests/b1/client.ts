import { response, type Request, type Response } from '../../packages/local/contracts.ts';
import bytes from './fixtures/standard.json?raw';
const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
const pending = new Map<string, (r: Response) => void>();
worker.onmessage = e => {
  const r = response.parse(e.data);
  if (r.id) {
    pending.get(r.id)?.(r);
    pending.delete(r.id);
  }
};

function send(body: Request['body']) {
  return new Promise<Response>(resolve => {
    const id = crypto.randomUUID();
    pending.set(id, resolve);
    worker.postMessage({ format: 'local-request-1', id, body });
  });
}
Object.assign(window, { send, worker });
document.querySelector('button')!.onclick = async () => {
  document.querySelector('pre')!.textContent = JSON.stringify(await send({ op: 'start', bytes }), null, 2);
};
