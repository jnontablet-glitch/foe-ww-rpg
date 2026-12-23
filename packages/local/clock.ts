export const policies = {
  settlement: { seconds: 600, primary: 1 }, dungeon: { seconds: 600, primary: 1 }, encounter: { seconds: 6 }
} as const;
export type Mode = keyof typeof policies;

export function charge(elapsed: number, mode: Mode) {
  if (!Object.hasOwn(policies, mode) || !Number.isSafeInteger(elapsed) || elapsed < 0)
    throw Error('clock');
  const end = elapsed + policies[mode].seconds;
  if (!Number.isSafeInteger(end))
    throw Error('clock');
  return end;
}

export function quiet(word: number) {
  const next = (Math.imul(1664525, word) + 1013904223) >>> 0;
  const face = Math.floor(next * 12 / 4294967296) + 1;
  return { word: next, face, eligibilityChecks: Number(face === 1), spawned: 0 };
}
