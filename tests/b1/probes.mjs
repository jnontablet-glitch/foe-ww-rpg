// Test runner only. B is a previously observed handle. N6 uses the authenticated fixture binding.
export function probe(id,s,other,B,act) {
  const h=s.origin.ids
  const accept = act(s, { verb: 'accept', target: h.clerk }), take = act(s, { verb: 'take', target: h.A });
  const deliver = act(s, { verb: 'deliver', target: h.clerk, item: h.A });

  return {
    N1: { ...accept, actor: h.clerk }, N2: act(s, { verb: 'accept', target: other.clerk }), N3: { ...accept, revision: 1 },
    N4: accept, N5: act(s, { verb: 'walk', path: [7] }), N6: take, N7: act(s, { verb: 'open', target: h.door }),
    N8: { ...take, action: { verb: 'walk', path: [13] } }, N9: act(s, { verb: 'take', target: B }), N10: take, N11: deliver,
    N12: act(s, { verb: 'deliver', target: h.clerk, item: B }), N13: { ...deliver, revision: s.state.revision - 1 },
    N14: { ...deliver, actor: h.clerk }, N15: act(s, { verb: 'deliver', target: h.clerk, item: other.A }),
    N16: s.commands.at(-1), N17: deliver, N18: { ...accept, action: { verb: 'walk', path: [[7, 1]] } },
    N19: { ...accept, action: { verb: 'climb' } }, N20: { ...accept, action: { verb: 'finish' } }, N31: s.commands[0]
  }[id];
}
