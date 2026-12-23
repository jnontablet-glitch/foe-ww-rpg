import { id, request, response, type Response } from './contracts.ts';
import { start, resolve, restore, project, snapshot, type Session } from './engine.ts';
import { read, persist, StorageFailure, Conflict } from './storage.ts';
import type { Catalog } from './publication.ts';
// One serialized writer per dedicated worker. No references to GMK or depot.

export function createSession(catalog: Catalog) {
  const pins = Object.freeze({ ...catalog });
  let active: Session | undefined, generation: string | null = null, head: number | null = null, recovering = false;
  async function dispatch(raw: unknown): Promise<Response> {
    const parsed = request.safeParse(raw);
    const reply = (status: Response['status'], extra: Partial<Response> = {}) => response.parse({
      format: 'local-response-1', id: id.safeParse((raw as {
        id?: unknown;
      })?.id).data ?? null, status, head, ...extra
    });
    if (!parsed.success)
      return reply('invalid');
    const b = parsed.data.body;
    try {
      if (b.op === 'start' || b.op === 'load' || b.op === 'import') {
        let next: Session, token: string;
        if (b.op === 'load') {
          const entry = await read(b.campaign, b.previous);
          next = await restore(entry.data, pins);
          token = entry.generation;
        }
        else {
          next = b.op === 'start' ? await start(b.bytes, pins) : await restore(b.data, pins);
          token = await persist(snapshot(next), null);
        }
        active = next;
        generation = token;
        head = next.state.revision;
        recovering = b.op === 'load' && !!b.previous;
        return reply('ok', { view: project(next) });
      }
      if (!active)
        return reply('invalid');
      if (b.op === 'act') {
        if (b.intent.campaign !== active.origin.ids.campaign)
          return reply('invalid');
        const step = resolve(active, b.intent);
        active = step.session;
        return reply('ok', { result: step.result });
      }
      if (b.campaign !== active.origin.ids.campaign)
        return reply('invalid');
      if (b.op === 'export')
        return reply('ok', { data: snapshot(active) });
      if (b.op === 'save') {
        generation = await persist(snapshot(active), generation, recovering);
        recovering = false;
        head = active.state.revision;
      }
      return reply('ok', { view: project(active) });
    }
    catch (e) {
      return reply(e instanceof Conflict ? 'conflict' : e instanceof StorageFailure ? 'storage' : 'invalid');
    }
  }
  let tail = Promise.resolve();
  return (input: unknown) => {
    const copy = structuredClone(input);
    const result = tail.then(() => dispatch(copy));
    tail = result.then(() => { }, () => { });
    return result;
  };
}
