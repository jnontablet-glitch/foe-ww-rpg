import { canonical } from './publication.ts';
import { z } from 'zod';
import { id, save } from './contracts.ts';
const row = z.strictObject({ generation: id, current: save, previous: save.nullable() });
type Row = z.infer<typeof row>;
export class Conflict extends Error {
}
export class StorageFailure extends Error {
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('west-local-1', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('campaigns');
    r.onsuccess = () => resolve(r.result);
    r.onerror = r.onblocked = () => reject(new StorageFailure());
  });
}
// Read and compare within the very same transaction that replaces the pair.

async function access(key: string, write?: (prior: unknown) => Row): Promise<unknown> {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('campaigns', write ? 'readwrite' : 'readonly');
      const store = tx.objectStore('campaigns');
      const r = store.get(key);
      let value: unknown, failure: unknown;
      tx.onabort = () => reject(failure ?? new StorageFailure());
      tx.oncomplete = () => resolve(value);
      r.onsuccess = () => {
        try {
          value = r.result;
          if (write) {
            value = write(value);
            store.put(value, key);
          }
        }
        catch (e) {
          failure = e;
          tx.abort();
        }
      };
    });
  }
  finally {
    db.close();
  }
}

export async function read(key: string, previous = false) {
  const pair = z.strictObject({ generation: id, current: z.unknown(), previous: z.unknown() }).parse(await access(key));
  const data = save.parse(previous ? pair.previous : pair.current);
  if (data.origin.ids.campaign !== key)
    throw new Error('campaign');
  return { generation: pair.generation, data };
}

export async function persist(input: unknown, expected: string | null, fromPrevious = false) {
  const current = save.parse(input), generation = crypto.randomUUID();
  await access(current.origin.ids.campaign, raw => {
    if (expected === null) {
      if (raw !== undefined)
        throw new Conflict();
      return { generation, current, previous: null };
    }
    const old = raw as Row | undefined;
    if (!old || expected !== old.generation)
      throw new Conflict();
    const previous = save.parse(fromPrevious ? old.previous : old.current);
    if (canonical(previous) === canonical(current)) {
      // Immediate recovery consumes the only valid snapshot. Never rotate
      // the discarded head back in or present the recovered save twice.
      if (fromPrevious)
        return { generation, current, previous: null };
      return { ...old, generation };
    }
    return { generation, current, previous };
  });
  return generation;
}
