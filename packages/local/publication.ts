import profile from './profile.json' with { type: 'json' };
export type Module = typeof profile;
export type Catalog = Readonly<Record<string, string>>;

export function canonical(value: unknown): string {
  return JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
}

export async function digest(text: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
}

export function template(exact = false): Module {
  const m = structuredClone(profile);
  if (exact) {
    m.version = '0.2.0-qa.exact';
    m.contact.caps = 20;
  }
  return m;
}

export function quote(a: number, b: number, n: number, d: number, r: number, s: number) {
  return Math.floor((a + b + 10) * n * r / (d * s));
}
// Closed structural profile. Matching the graph exactly proves both approach paths.

function match(x: any, y: any, path: string) {
  if (x === y)
    return;
  if (!x || !y || typeof y !== 'object' || typeof x !== 'object' || Array.isArray(x) !== Array.isArray(y))
    throw Error(path);
  for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
    if (!Object.hasOwn(y, k) || !Object.hasOwn(x, k))
      throw Error(path + '.' + k);
    match(x[k], y[k], path + '.' + k);
  }
}

export function validate(value: unknown): Module {
  const m = value as Module;
  const expected = template(m?.version === '0.2.0-qa.exact');
  // Narrative text is plain data. Only reviewed byte pins may enter a campaign.
  const request = m?.quest?.request;
  if (typeof request !== 'string' || !request.trim() || request.length > 500 || /[<>\p{Cc}]/u.test(request))
    throw Error('module.quest.request');
  expected.quest.request = request;
  if (m.contact?.caps < 20)
    throw Error('module.contact.caps');
  if (m.objects?.[0]?.id === m.objects?.[1]?.id)
    throw Error('module.objects.1.id');
  match(m, expected, 'module');
  return expected;
}

export async function publish(value: unknown) {
  const module = validate(value), bytes = canonical(module);
  return { module, bytes, pin: await digest(bytes) };
}

export async function load(bytes: string, catalog: Catalog) {
  if (typeof bytes !== 'string' || bytes.length > 8192)
    throw Error('size');
  const artifact = await publish(JSON.parse(bytes));
  const key = artifact.module.version === profile.version ? 'standard' : 'exact';
  if (artifact.bytes !== bytes || catalog[key] !== artifact.pin)
    throw Error('pin');
  return artifact;
}
