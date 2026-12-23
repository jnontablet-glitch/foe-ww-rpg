import { createSession } from '../../packages/local/session.ts';
import catalog from './catalog.json' with { type: 'json' };
const send = createSession(catalog);
self.onmessage = async (e) => self.postMessage(await send(e.data));
