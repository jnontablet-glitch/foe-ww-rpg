import { z } from 'zod';
export const id = z.uuid();
export const ids = z.strictObject({ campaign: id, actor: id, clerk: id, A: id, B: id, door: id }).refine(x => new Set(Object.values(x)).size === 6);
const count = z.int().nonnegative();
const position = z.int().min(0).max(12);
export const action = z.discriminatedUnion('verb', [
  z.strictObject({ verb: z.literal('walk'), path: z.array(position).min(1).max(12) }),
  z.strictObject({ verb: z.enum(['accept', 'take', 'open']), target: id }),
  z.strictObject({ verb: z.literal('deliver'), target: id, item: id }),
  z.strictObject({ verb: z.literal('close') })
]);
export const intent = z.strictObject({ format: z.literal('local-intent-1'), campaign: id, actor: id,
  command: id, revision: count, action });
export type Intent = z.infer<typeof intent>;
export type Action = z.infer<typeof action>;
export const origin = z.strictObject({ ids, seed: count.max(0xffffffff), bytes: z.string().max(8192), pin: z.string().regex(/^[a-f0-9]{64}$/) });
export type Origin = z.infer<typeof origin>;
const flag = count.max(1);
const event = z.strictObject({
  seq: count, revision: count, roundOrdinal: count, elapsedSeconds: count,
  kind: z.enum(['created', 'accepted', 'reserved', 'charged', 'reset', 'moved', 'opened', 'held', 'quiet', 'received', 'credited', 'claimed', 'paid']),
  policy: z.enum(['unbound', 'settlement', 'dungeon']),
  face: count.min(1).max(12).optional(), eligibilityChecks: flag.optional(), spawned: z.literal(0).optional()
});
const state = z.strictObject({
  revision: count, x: position, open: z.boolean(), physicalZone: z.enum(['yard', 'annex']),
  roundOrdinal: count, policy: z.enum(['unbound', 'dungeon']), boundPrimary: z.literal('annex').nullable(),
  primaryRemaining: flag, pendingActivity: z.literal('retrieve A').nullable(),
  distanceUsedFt: count.max(3000), elapsedSeconds: count, closeEligible: z.boolean(), settlementExchanges: count.max(2),
  dp6Draws: flag, word: count.max(0xffffffff), events: z.array(event).max(48),
  contract: z.enum(['offered', 'active', 'complete']), acceptedEvents: flag,
  A: z.enum(['shelf', 'Brass Key', 'Carbon Copy']), B: z.literal('shelf'), leaderFree: flag, receiverFree: flag,
  parcelSlotsFree: flag, reserved: count, leaderCaps: count, issuerCaps: count, receipt: z.literal('Carbon Copy/A').nullable(),
  credit: z.literal('Brass Key').nullable(), claimCount: flag, paidCaps: count
});
export const save = z.strictObject({ format: z.literal('local-save-1'), origin, commands: z.array(intent).max(32), snapshot: state });
const item = z.strictObject({ handle: id, name: z.string(), mark: z.string() });
export const view = z.strictObject({
  format: z.literal('local-view-1'), campaign: id, actor: id, revision: count, year: z.literal(299), leader: z.string(),
  physicalZone: z.enum(['yard', 'annex']), x: position, roundOrdinal: count, elapsedSeconds: count,
  primaryRemaining: count.max(1), distanceUsedFt: count, closeEligible: z.boolean(),
  policy: z.enum(['unbound', 'dungeon']), contract: z.enum(['offered', 'active', 'complete']),
  objective: z.string(), reward: count, caps: count, receipt: z.string().nullable(),
  inventory: z.array(item), objects: z.array(item), contact: z.strictObject({ handle: id, name: z.string() }).nullable(),
  door: z.strictObject({ handle: id, open: z.boolean() }).nullable(), actions: z.array(action)
});
export type View = z.infer<typeof view>;
export const result = z.strictObject({ format: z.literal('local-result-1'), status: z.enum(['ok', 'retry', 'conflict', 'stale', 'invalid']),
  committedRevision: count.nullable(), view });
export const request = z.strictObject({ format: z.literal('local-request-1'), id, body: z.discriminatedUnion('op', [
    z.strictObject({ op: z.literal('start'), bytes: z.string().max(8192) }),
    z.strictObject({ op: z.literal('load'), campaign: id, previous: z.boolean().optional() }),
    z.strictObject({ op: z.literal('import'), data: save }),
    z.strictObject({ op: z.literal('act'), intent }),
    z.strictObject({ op: z.enum(['save', 'export', 'inspect']), campaign: id })
  ]) });
export const response = z.strictObject({ format: z.literal('local-response-1'), id: id.nullable(),
  status: z.enum(['ok', 'invalid', 'conflict', 'storage']), head: count.nullable(), view: view.optional(),
  result: result.optional(), data: save.optional() });
export type Request = z.infer<typeof request>;
export type Response = z.infer<typeof response>;
