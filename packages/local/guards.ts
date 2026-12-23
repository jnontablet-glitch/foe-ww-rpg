// Internal pure predicates. Only the test runner constructs isolated fault inputs.

export function pickup(grip: number, slots: number) {
  return grip < 1 ? 'leader-grip' : slots < 1 ? 'capacity' : null;
}

export function handoff(held: boolean, grip: number, reserved: number, balance: number) {
  return !held ? 'custody' : grip < 1 ? 'recipient-grip' : reserved !== 20 ? 'reserve' : balance < 20 ? 'funds' : null;
}

export function cleared(previous: boolean) { return previous ? null : 'first-opening'; }
