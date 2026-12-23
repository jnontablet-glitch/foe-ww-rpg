import * as wire from './contracts.ts';
import type { Action, Intent, Origin } from './contracts.ts';
import { canonical, load, type Catalog, type Module } from './publication.ts';
import { charge, quiet, type Mode } from './clock.ts';
import { cleared, handoff, pickup } from './guards.ts';
type Policy = 'unbound' | 'dungeon';
type Event = {
  seq: number;
  revision: number;
  roundOrdinal: number;
  elapsedSeconds: number;
  kind: string;
  policy: Mode | 'unbound';
  face?: number;
  eligibilityChecks?: number;
  spawned?: number;
};

function initial(m: Module, o: Origin) {
  return {
    revision: 0, x: 0, open: false, physicalZone: 'yard', roundOrdinal: 1, policy: 'unbound' as Policy,
    boundPrimary: null as string | null, primaryRemaining: 1, pendingActivity: null as string | null,
    distanceUsedFt: 0, elapsedSeconds: 0, closeEligible: false, settlementExchanges: 0,
    dp6Draws: 0, word: o.seed, events: [] as Event[], contract: 'offered', acceptedEvents: 0,
    A: 'shelf', B: 'shelf', leaderFree: 1, receiverFree: 1, parcelSlotsFree: 1, reserved: 0,
    leaderCaps: m.start.caps, issuerCaps: m.contact.caps, receipt: null as string | null,
    credit: null as string | null, claimCount: 0, paidCaps: 0
  };
}
type State = ReturnType<typeof initial>;
export type Session = {
  origin: Origin;
  module: Module;
  state: State;
  commands: Intent[];
};

function event(s: State, kind: string, policy: Event['policy'] = s.policy, detail: Partial<Pick<Event, 'face' | 'eligibilityChecks' | 'spawned'>> = {}) {
  s.events.push({ seq: s.events.length + 1, revision: s.revision, roundOrdinal: s.roundOrdinal,
    elapsedSeconds: s.elapsedSeconds, kind, policy, ...detail });
}

async function begin(input: Origin, catalog: Catalog): Promise<Session> {
  const o = wire.origin.parse(input);
  const { module, pin } = await load(o.bytes, catalog);
  if (pin !== o.pin)
    throw Error('pin');
  const state = initial(module, o);
  event(state, 'created');
  return { origin: o, module, state, commands: [] };
}

export async function start(bytes: string, catalog: Catalog, seed = crypto.getRandomValues(new Uint32Array(1))[0]!) {
  const { pin } = await load(bytes, catalog);
  const uuid = () => crypto.randomUUID();
  const ids = { campaign: uuid(), actor: uuid(), clerk: uuid(), A: uuid(), B: uuid(), door: uuid() };
  return begin({ ids, seed, bytes, pin }, catalog);
}

function foreign(o: Origin, a: Action) {
  const known = Object.values(o.ids);
  return ('target' in a && !known.includes(a.target)) || ('item' in a && !known.includes(a.item));
}
// Only Last Dispatch selects directed legs. The underlying crossing is bidirectional.

function pathOK(s: State, path: number[]) {
  if (s.contract !== 'active' || s.roundOrdinal !== 2 || !path.length || s.distanceUsedFt + 5 * path.length > 3000)
    return false;
  let x = s.x;
  const step = s.A === 'shelf' ? 1 : -1;
  for (const next of path) {
    if (next !== x + step || next < 0 || next > 12 || (!s.open && Math.min(next, x) === 6))
      return false;
    x = next;
  }
  return true;
}

function allowed({ state: s, origin: { ids: h }, module: m }: Session, a: Action) {
  switch (a.verb) {
    case 'accept': return a.target === h.clerk && s.contract === 'offered' && s.x === 0 && s.issuerCaps >= 20;
    case 'walk': return pathOK(s, a.path);
    case 'open': return a.target === h.door && s.x === 6 && !s.open && !cleared(m.geometry.crossing.openedPreviously);
    case 'take': return a.target === h.A && s.x === 12 && s.contract === 'active' && s.A === 'shelf'
      && !pickup(s.leaderFree, s.parcelSlotsFree) && s.primaryRemaining === 1;
    case 'close': return s.closeEligible && s.x === 0 && s.policy === 'dungeon' && s.A === 'Brass Key';
    case 'deliver': return s.contract === 'active' && a.target === h.clerk && a.item === h.A && s.x === 0
      && !handoff(s.A === 'Brass Key', s.receiverFree, s.reserved, s.issuerCaps) && s.roundOrdinal === 3;
  }
}

function close(s: State, mode: 'settlement' | 'dungeon') {
  if (mode === 'settlement') {
    if (!s.primaryRemaining || s.boundPrimary !== null || s.physicalZone !== 'yard')
      throw Error('ownership');
    s.primaryRemaining = 0;
    s.settlementExchanges++;
  }
  else if (s.primaryRemaining || s.boundPrimary !== 'annex' || !s.closeEligible)
    throw Error('ownership');
  s.elapsedSeconds = charge(s.elapsedSeconds, mode);
  event(s, 'charged', mode);
  if (mode === 'dungeon') {
    const { word, ...detail } = quiet(s.word);
    s.word = word;
    s.dp6Draws++;
    event(s, 'quiet', mode, detail);
  }
  s.closeEligible = false;
  s.primaryRemaining = 1;
  s.distanceUsedFt = 0;
  s.pendingActivity = s.boundPrimary = null;
  s.policy = 'unbound';
  event(s, 'reset', mode);
  s.roundOrdinal++;
}

function apply(s: State, a: Action) {
  s.revision++;
  switch (a.verb) {
    case 'accept':
      s.contract = 'active';
      s.acceptedEvents++;
      event(s, 'accepted', 'settlement');
      s.reserved = 20;
      event(s, 'reserved', 'settlement');
      close(s, 'settlement');
      break;
    case 'walk':
      s.distanceUsedFt += 5 * a.path.length;
      s.x = a.path.at(-1)!;
      s.physicalZone = s.x > 6 ? 'annex' : 'yard';
      s.closeEligible = s.x === 0 && s.boundPrimary === 'annex';
      event(s, 'moved');
      break;
    case 'open':
      s.open = true;
      event(s, 'opened');
      break;
    case 'take':
      s.A = 'Brass Key';
      s.leaderFree--;
      s.parcelSlotsFree--;
      s.policy = 'dungeon';
      s.boundPrimary = 'annex';
      s.pendingActivity = 'retrieve A';
      s.primaryRemaining--;
      event(s, 'held');
      break;
    case 'close':
      close(s, 'dungeon');
      break;
    case 'deliver':
      s.A = 'Carbon Copy';
      s.receiverFree--;
      s.leaderFree++;
      s.parcelSlotsFree++;
      s.receipt = 'Carbon Copy/A';
      event(s, 'received', 'settlement');
      s.credit = 'Brass Key';
      event(s, 'credited', 'settlement');
      s.claimCount++;
      event(s, 'claimed', 'settlement');
      s.paidCaps = s.reserved;
      s.reserved = 0;
      s.issuerCaps -= s.paidCaps;
      s.leaderCaps += s.paidCaps;
      s.contract = 'complete';
      event(s, 'paid', 'settlement');
      close(s, 'settlement');
  }
}

export function project(session: Session) {
  const { state: s, origin: { ids: h }, module: m } = session;
  const actions: Action[] = [];
  const offer = (a: Action) => { if (allowed(session, a))
    actions.push(a); };
  offer({ verb: 'accept', target: h.clerk });
  for (const step of [-1, 1]) {
    const path: number[] = [];
    for (let n = 1; n <= 12; n++) {
      path.push(s.x + step * n);
      if (!pathOK(s, path))
        break;
      offer({ verb: 'walk', path: [...path] });
    }
  }
  offer({ verb: 'open', target: h.door });
  offer({ verb: 'take', target: h.A });
  offer({ verb: 'close' });
  offer({ verb: 'deliver', target: h.clerk, item: h.A });
  const items = m.objects.map(({ name, mark }, i) => ({ name, mark, handle: i ? h.B : h.A }));
  return wire.view.parse({ format: 'local-view-1', campaign: h.campaign, actor: h.actor, leader: 'Brass Key', year: 299,
    revision: s.revision, x: s.x, physicalZone: s.physicalZone, roundOrdinal: s.roundOrdinal, policy: s.policy,
    elapsedSeconds: s.elapsedSeconds, primaryRemaining: s.primaryRemaining, distanceUsedFt: s.distanceUsedFt,
    closeEligible: s.closeEligible, contract: s.contract, objective: m.quest.request, reward: 20, caps: s.leaderCaps,
    receipt: s.receipt ? 'Carbon Copy received the pouch. Brass Key earned 20 caps.' : null,
    contact: s.x === 0 ? { handle: h.clerk, name: m.contact.name } : null,
    door: s.x === 6 || s.x === 7 ? { handle: h.door, open: s.open } : null,
    inventory: s.A === 'Brass Key' ? [items[0]] : [], objects: s.x === 12 ? items.slice(s.A === 'shelf' ? 0 : 1) : [], actions });
}

export function command(v: wire.View, action: Action): Intent {
  return wire.intent.parse({ format: 'local-intent-1', command: crypto.randomUUID(), campaign: v.campaign,
    actor: v.actor, revision: v.revision, action });
}
// Return the new session only after staging, effect processing and output validation.

export function resolve(session: Session, input: unknown) {
  const reply = (status: 'ok' | 'retry' | 'conflict' | 'stale' | 'invalid', committedRevision: number | null = null, next = session) => ({ session: next, result: wire.result.parse({ format: 'local-result-1', status, committedRevision, view: project(next) }) });
  const parsed = wire.intent.safeParse(input);
  if (!parsed.success)
    return reply('invalid');
  const c = parsed.data, h = session.origin.ids;
  if (c.campaign !== h.campaign || c.actor !== h.actor || foreign(session.origin, c.action))
    return reply('invalid');
  const old = session.commands.find(x => x.command === c.command);
  if (old)
    return canonical(old) === canonical(c) ? reply('retry', old.revision + 1) : reply('conflict');
  if (c.revision !== session.state.revision)
    return reply('stale');
  if (!allowed(session, c.action))
    return reply('invalid');
  const state = structuredClone(session.state);
  apply(state, c.action);
  return reply('ok', state.revision, { ...session, state, commands: [...session.commands, c] });
}

export function snapshot(session: Session) {
  return wire.save.parse({ format: 'local-save-1', origin: session.origin, commands: session.commands, snapshot: session.state });
}

export async function restore(data: unknown, catalog: Catalog) {
  const saved = wire.save.parse(data);
  let session = await begin(saved.origin, catalog);
  for (const cmd of saved.commands) {
    const next = resolve(session, cmd);
    if (next.result.status !== 'ok')
      throw Error('history');
    session = next.session;
  }
  if (canonical(saved.snapshot) !== canonical(session.state))
    throw Error('snapshot');
  return session;
}
