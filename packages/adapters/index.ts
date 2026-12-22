import type { Snapshot } from '../contracts/index.ts'
import { Preview } from '../core/index.ts'

// In-memory test port only. The authoring library never receives a campaign store.
export class MemoryStore {
  #head?: Snapshot
  #previous?: Snapshot
  read(previous = false) {
    return structuredClone(previous ? this.#previous : this.#head)
  }
  write(input: Snapshot, expected: number | null, abort = false) {
    const staged = Preview.reopen(input).snapshot()
    if ((this.#head?.state.revision ?? null) !== expected) throw Error('write conflict')
    if (
      this.#head &&
      (this.#head.state.campaign !== staged.state.campaign ||
        JSON.stringify(this.#head.module) !== JSON.stringify(staged.module) ||
        this.#head.state.rng.seed !== staged.state.rng.seed ||
        staged.state.revision <= this.#head.state.revision ||
        !this.#head.state.events.every(
          (e, i) => JSON.stringify(e) === JSON.stringify(staged.state.events[i]),
        ))
    )
      throw Error('divergent history')
    if (abort) throw Error('write aborted')
    this.#previous = this.#head
    this.#head = staged
  }
}
