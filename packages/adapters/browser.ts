import { restore, type Save } from '../runtime/index.ts'

export const dbName = 'west-006-b'
export function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(dbName, 1)
    req.onupgradeneeded = () => {
      for (const k of ['heads', 'saves', 'people', 'drafts']) req.result.createObjectStore(k)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
export function saveDraft(db: IDBDatabase, text: string) {
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction('drafts', 'readwrite')
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
    tx.objectStore('drafts').put(text, 'depot')
  })
}
export function readDraft(db: IDBDatabase) {
  return new Promise<string>((resolve, reject) => {
    const req = db.transaction('drafts').objectStore('drafts').get('depot')
    req.onsuccess = () => (req.result ? resolve(req.result) : reject(Error('No saved project')))
    req.onerror = () => reject(req.error)
  })
}
type Head = { revision: number; previous: number | null }
const stores = ['heads', 'saves', 'people']
export function read(db: IDBDatabase, id: string) {
  return new Promise<Save | undefined>((resolve, reject) => {
    const tx = db.transaction(stores)
    tx.onabort = () => reject(tx.error)
    const req = tx.objectStore('heads').get(id)
    req.onsuccess = () => {
      const head = req.result as Head | undefined
      if (!head) return resolve(undefined)
      const get = tx.objectStore('saves').get(id + '/' + head.revision)
      get.onsuccess = () => {
        try {
          const s = restore(get.result)
          if (s.campaign !== id || s.revision !== head.revision) throw Error('Head mismatch')
          resolve(s)
        } catch (e) {
          reject(e)
        }
      }
    }
  })
}
export function commit(db: IDBDatabase, input: Save, expected: number | null, abort = false) {
  const s = restore(input)
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(stores, 'readwrite'),
      heads = tx.objectStore('heads'),
      saves = tx.objectStore('saves'),
      people = tx.objectStore('people')
    let reason = ''
    const fail = (message: string) => {
      reason = message
      tx.abort()
    }
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(Error(reason || tx.error?.message || 'Storage unavailable'))
    const req = heads.get(s.campaign)
    req.onsuccess = () => {
      const current = req.result as Head | undefined
      if ((current?.revision ?? null) !== expected)
        return fail('Save conflict. Reload the campaign.')
      if (current && s.revision <= current.revision) return fail('No new actions to save')
      const key = s.definition.id + '@' + s.definition.revision
      const def = people.get(key)
      def.onsuccess = () => {
        if (def.result && JSON.stringify(def.result) !== JSON.stringify(s.definition))
          return fail('Character revision conflict')
        if (!def.result) people.add(s.definition, key)
        saves.add(s, s.campaign + '/' + s.revision)
        if (current?.previous != null) saves.delete(s.campaign + '/' + current.previous)
        const staged = heads.put({ revision: s.revision, previous: expected }, s.campaign)
        if (abort) staged.onsuccess = () => fail('Transaction aborted')
      }
    }
  })
}
