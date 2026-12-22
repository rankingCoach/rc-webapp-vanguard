// Pure rules of the run-time benchmarks (plan 02 §1 and §5): the declared scenario and metric manifest, record
// validation, statistics, the pair verdict and the stored-result checks. No file system, no processes: run.mjs does the
// measuring and calls these; tools/_selftest/perf.selftest.mjs calls them with small in-memory inputs.
//
// Review m0-part2a findings 6, 15, 16 (and the count side of 17) are closed here:
//   - a pair verdict exists only when both sides measured exactly MANIFEST with the prescribed counts (6);
//   - power, per-round paired statistics and an absolute allowance for small timings decide validity (15);
//   - a stored result is checked against its schema and the exact inventory, and a comparison with it is diagnostic (16).

import { createHash } from 'node:crypto';

export const TOLERANCE_PCT = 10;

/** The prescribed full run. A pair with anything less is measured and reported, but is not a gate verdict. */
export const PRESCRIBED = Object.freeze({ runs: 15, warmups: 5, rounds: 3, attempts: 3 });

/**
 * The scenario and metric manifest, declared once. A metric is 'ms' (a duration, gated by percentage) or 'count'
 * (gated on any increase). Both sides of a pair, and a stored result, must carry exactly this inventory.
 */
export const MANIFEST = Object.freeze({
  'mount-button-500': { actualMs: 'ms', wallMs: 'ms' },
  'mount-input-200': { actualMs: 'ms', wallMs: 'ms' },
  'mount-checkbox-200': { actualMs: 'ms', wallMs: 'ms' },
  'mount-select-closed-100': { actualMs: 'ms', wallMs: 'ms' },
  'icon-300x30': { actualMs: 'ms', wallMs: 'ms', allGlyphsMs: 'ms' },
  'text-2000-plain': { actualMs: 'ms', wallMs: 'ms' },
  'text-2000-markup': { actualMs: 'ms', wallMs: 'ms' },
  'select-1000': { openToOptionsMs: 'ms', openFirstOptionMs: 'ms', openActualMs: 'ms', type3SyncMs: 'ms', type3ActualMs: 'ms', type3WallMs: 'ms' },
  'datatable-200x8': { mountActualMs: 'ms', mountWallMs: 'ms', sortActualMs: 'ms', sortWallMs: 'ms' },
  'modal-20': { cyclesActualMs: 'ms', openToDialogMs: 'ms', cyclesWallMs: 'ms', retainedNodes: 'count' },
  'stylesheet-2000': { recalcStyleMs: 'ms', layoutMs: 'ms', wallMs: 'ms', parseMs: 'ms' },
  'look-switch-2000': { toDefaultRecalcStyleMs: 'ms', toDefaultLayoutMs: 'ms', toClassicRecalcStyleMs: 'ms', toClassicLayoutMs: 'ms', wallMs: 'ms' },
});
export const SCENARIOS = Object.keys(MANIFEST);
export const metricKeys = (scenarios = SCENARIOS) => scenarios.flatMap((s) => Object.keys(MANIFEST[s]).map((m) => `${s}/${m}`)).sort();
export const kindOf = (key) => { const [s, m] = key.split('/'); return MANIFEST[s]?.[m] ?? null; };

/**
 * The informational set: an explicit list, never derived from a ratio or a noise run. These metrics are reported and
 * never gated. Plan 02 §5: "The Select's 'type three characters' update is informational" (the typeahead buffer
 * resets after 500 ms, so the step is taken once per run; React does about 0.2 ms of work there).
 */
export const INFORMATIONAL = Object.freeze({
  'select-1000/type3SyncMs': 'plan 02 §5: the typeahead step is informational (session spread 23.1 % on 2026-12-15, control 2b683654)',
  'select-1000/type3ActualMs': 'plan 02 §5: the typeahead step is informational (about 0.2 ms of React work, at the timer resolution)',
});

/**
 * Absolute resolution allowance. performance.now() and the Profiler report in 0.1 ms steps in this setup; a median
 * difference of two such steps is resolution, not a regression. It applies only where the median of the reference is
 * below SMALL_MS (before the repair those metrics were not gated at all); from SMALL_MS up the gate is the plain
 * percentage, unchanged.
 */
export const RESOLUTION_MS = 0.2;
export const SMALL_MS = 1;

/** The highest value of `key` that is still within tolerance of `reference`. Infinity for informational metrics. */
export function limitFor(key, reference) {
  if (INFORMATIONAL[key]) return Infinity;
  if (kindOf(key) === 'count') return reference;
  const pct = reference * (1 + TOLERANCE_PCT / 100);
  return reference < SMALL_MS ? pct + RESOLUTION_MS : pct;
}
export const gateOf = (key) => (INFORMATIONAL[key] ? 'none' : kindOf(key) === 'count' ? 'abs' : 'pct');

// ------------------------------------------------------------------------------------------------ statistics
const quantile = (sorted, q) => {
  if (!sorted.length) return null;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
};
/** Rounds for display only. Verdicts are taken on raw values (review m0-part2c finding 35). */
export const r3 = (x) => (x === null || x === undefined ? x : Math.round(x * 1000) / 1000);
export const median = (values) => quantile([...values].sort((a, b) => a - b), 0.5);
/** Raw statistics (no rounding). */
export const stats = (values) => {
  const s = [...values].sort((a, b) => a - b);
  return { median: quantile(s, 0.5), p25: quantile(s, 0.25), p75: quantile(s, 0.75), min: s[0] ?? null, max: s.at(-1) ?? null, runs: s.length };
};

// ------------------------------------------------------------------------------------------------ records
/**
 * Checks the sample records of one side against the manifest and the counts asked for. Returns a list of problems;
 * empty means every scenario of `scenarios` reported, in every round, indices 0..warmups+perRound-1 exactly once, the
 * first `warmups` flagged as warm-ups, every metric of the manifest and nothing else, each a finite number (a count:
 * a non-negative integer), with the right side and round.
 *   expect: { side, rounds: [round numbers], warmups, perRound, scenarios }
 */
export function validateRecords(records, expect) {
  const problems = [];
  const { side, rounds, warmups, perRound, scenarios } = expect;
  const wanted = new Set(scenarios);
  const seen = new Map(); // `${scenario}#${round}` -> Set of indices
  if (!Array.isArray(records) || !records.length) return [`${side}: no sample records`];
  records.forEach((rec, i) => {
    const where = `${side} record ${i}`;
    if (!rec || typeof rec !== 'object') { problems.push(`${where}: not an object`); return; }
    if (rec.side !== side) problems.push(`${where}: side ${JSON.stringify(rec.side)}, expected ${JSON.stringify(side)}`);
    if (!wanted.has(rec.scenario)) { problems.push(`${where}: scenario ${JSON.stringify(rec.scenario)} is not in the manifest of this run`); return; }
    if (!rounds.includes(rec.round)) problems.push(`${where}: round ${JSON.stringify(rec.round)}, expected one of ${rounds.join(',')}`);
    if (!Number.isInteger(rec.index) || rec.index < 0 || rec.index >= warmups + perRound) problems.push(`${where}: index ${JSON.stringify(rec.index)} outside 0..${warmups + perRound - 1}`);
    else if (rec.warmup !== rec.index < warmups) problems.push(`${where}: warmup flag ${JSON.stringify(rec.warmup)} at index ${rec.index} (${warmups} warm-ups)`);
    const slot = `${rec.scenario}#${rec.round}`;
    if (!seen.has(slot)) seen.set(slot, new Set());
    if (seen.get(slot).has(rec.index)) problems.push(`${where}: index ${rec.index} of ${slot} reported twice`);
    seen.get(slot).add(rec.index);
    const declared = MANIFEST[rec.scenario];
    const sample = rec.sample && typeof rec.sample === 'object' ? rec.sample : null;
    if (!sample) { problems.push(`${where}: no sample object`); return; }
    for (const m of Object.keys(declared)) {
      const v = sample[m];
      if (typeof v !== 'number' || !Number.isFinite(v)) problems.push(`${where}: ${rec.scenario}/${m} is ${JSON.stringify(v)}, not a finite number`);
      else if (declared[m] === 'count' && (!Number.isInteger(v) || v < 0)) problems.push(`${where}: ${rec.scenario}/${m} = ${v} is not a count`);
      else if (declared[m] === 'ms' && v < 0) problems.push(`${where}: ${rec.scenario}/${m} = ${v} is negative`);
    }
    for (const m of Object.keys(sample)) if (!(m in declared)) problems.push(`${where}: ${rec.scenario}/${m} is not in the manifest`);
  });
  for (const s of scenarios) {
    for (const r of rounds) {
      const got = seen.get(`${s}#${r}`)?.size ?? 0;
      if (got !== warmups + perRound) problems.push(`${side}: ${s} round ${r} has ${got} of ${warmups + perRound} runs (${warmups} warm-ups + ${perRound})`);
    }
  }
  return problems;
}

/** Measured (non-warm-up) values per metric, pooled and per round. Call only on validated records. */
export function collect(records, scenarios = SCENARIOS) {
  const out = {};
  for (const key of metricKeys(scenarios)) out[key] = { values: [], rounds: {}, first: null };
  const sorted = [...records].sort((a, b) => a.round - b.round || a.index - b.index);
  const firstRound = Math.min(...sorted.map((r) => r.round));
  for (const rec of sorted) {
    for (const [metric, value] of Object.entries(rec.sample)) {
      const key = `${rec.scenario}/${metric}`;
      const slot = out[key];
      if (!slot) continue;
      if (rec.round === firstRound && rec.index === 0) slot.first = value;
      if (rec.warmup) continue;
      slot.values.push(value);
      (slot.rounds[rec.round] ??= []).push(value);
    }
  }
  return out;
}
export const summarise = (collected) => Object.fromEntries(Object.entries(collected).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, {
  ...stats(v.values),
  first: v.first,
  roundMedians: Object.fromEntries(Object.entries(v.rounds).map(([r, vals]) => [r, median(vals)])),
  samples: v.values,
}]));

// ------------------------------------------------------------------------------------------------ pair verdict
/**
 * Validity of a pair as a gate: the conditions under which its numbers may decide anything. Returns the reasons it is
 * not a gate verdict (empty: it is one).
 *   settings: { runs, warmups, rounds, only[] }   power: ['AC Power', ...] every reading taken during the pair
 */
export function gateValidity({ settings, power }) {
  const reasons = [];
  if (settings.only?.length) reasons.push(`restricted with --only (${settings.only.join(',')})`);
  for (const k of ['runs', 'warmups', 'rounds']) {
    if (settings[k] !== PRESCRIBED[k]) reasons.push(`--${k} ${settings[k]}, the gate prescribes ${PRESCRIBED[k]}`);
  }
  if (!Array.isArray(power) || !power.length) reasons.push('power source not read');
  else if (!power.every((p) => p === 'AC Power')) reasons.push(`not on mains power throughout (readings: ${[...new Set(power.map(String))].join(', ')})`);
  return reasons;
}

/**
 * Compares one attempt (control and candidate records of the same rounds, validated) metric by metric.
 *   fail          pooled candidate median above the limit of the pooled control median (the rule before the repair,
 *                 now with an allowance only below SMALL_MS), or for a count any increase of median or maximum;
 *   inconclusive  pooled within, but in at least one round the candidate's round median is above the limit of that
 *                 round's control median: the spread between rounds is as large as the tolerance;
 *   pass          pooled within and every paired round within;
 *   info          on the explicit informational list.
 */
export function compareAttempt(controlRecords, candidateRecords, scenarios = SCENARIOS) {
  const A = summarise(collect(controlRecords, scenarios));
  const B = summarise(collect(candidateRecords, scenarios));
  const metrics = {};
  for (const key of metricKeys(scenarios)) {
    const a = A[key];
    const b = B[key];
    const gate = gateOf(key);
    const rounds = Object.keys(a.roundMedians).sort((x, y) => x - y);
    const paired = rounds.map((r) => {
      const ra = a.roundMedians[r];
      const rb = b.roundMedians[r];
      return { round: Number(r), control: ra, candidate: rb, changePct: ra ? r3(((rb - ra) / ra) * 100) : null, within: rb <= limitFor(key, ra) + 1e-9 };
    });
    let verdict;
    if (a.runs === 0 || b.runs === 0 || a.median === null || b.median === null) verdict = 'missing';
    else if (gate === 'none') verdict = 'info';
    else if (b.median > limitFor(key, a.median) + 1e-9 || (gate === 'abs' && b.max > a.max)) verdict = 'fail';
    else if (paired.some((p) => !p.within)) verdict = 'inconclusive';
    else verdict = 'pass';
    const spread = (m) => { const v = Object.values(m); const lo = Math.min(...v); const hi = Math.max(...v); return lo > 0 ? r3(((hi - lo) / lo) * 100) : hi === lo ? 0 : null; };
    metrics[key] = {
      gate,
      ...(INFORMATIONAL[key] ? { informational: INFORMATIONAL[key] } : {}),
      limit: Number.isFinite(limitFor(key, a.median)) ? r3(limitFor(key, a.median)) : null,
      control: a,
      candidate: b,
      changePct: a.median ? r3(((b.median - a.median) / a.median) * 100) : null,
      paired,
      roundSpreadPct: { control: spread(a.roundMedians), candidate: spread(b.roundMedians) },
      verdict,
    };
  }
  const by = (v) => Object.keys(metrics).filter((k) => metrics[k].verdict === v);
  const missing = by('missing');
  const failed = by('fail');
  const inconclusive = by('inconclusive');
  const verdict = missing.length ? 'invalid' : failed.length ? 'fail' : inconclusive.length ? 'inconclusive' : 'pass';
  return { verdict, metrics, failed, inconclusive, missing };
}

/**
 * The verdict over the attempts of a pair (at most PRESCRIBED.attempts; run.mjs stops at the first fail or pass).
 * fail if any attempt failed; pass only if the last attempt passed AND the old pooled rule holds over the records of
 * all attempts together (so repeating cannot launder a slower median); inconclusive otherwise.
 *   attempts: [{ control: records, candidate: records }]
 */
export function pairVerdict(attempts, scenarios = SCENARIOS) {
  const judged = attempts.map((a) => compareAttempt(a.control, a.candidate, scenarios));
  const all = compareAttempt(attempts.flatMap((a) => a.control), attempts.flatMap((a) => a.candidate), scenarios);
  const pooledFailed = all.failed;
  let verdict;
  if (judged.some((j) => j.verdict === 'invalid')) verdict = 'invalid';
  else if (judged.some((j) => j.verdict === 'fail') || pooledFailed.length) verdict = 'fail';
  else if (judged.at(-1)?.verdict === 'pass') verdict = 'pass';
  else verdict = 'inconclusive';
  const failed = [...new Set([...judged.flatMap((j) => j.failed), ...pooledFailed])].sort();
  return { verdict, attempts: judged, pooled: all, failed, inconclusive: judged.at(-1)?.inconclusive ?? [] };
}

/**
 * Exit statuses of run.mjs (review m0-part2d-a finding 27: 0 is reserved for one thing).
 *   0 control/candidate pair within tolerance: a gate verdict      1 slower than allowed (or, diagnostic, worse)
 *   2 usage or refused evidence      3 not a gate verdict      4 a step failed      5 inconclusive
 *   6 harness difference (byte-identical archives measured different)
 *   7 measured, diagnostic only: a single or repeat run, a stored comparison within, --install-only done
 *   8 A/A passed: usable as the reference of a control/candidate pair, not itself a gate verdict on any archive
 */
export const EXIT = Object.freeze({ PASS: 0, SLOWER: 1, USAGE: 2, NOT_GATE: 3, STEP: 4, INCONCLUSIVE: 5, HARNESS: 6, DIAGNOSTIC: 7, AA_PASSED: 8 });
/**
 * Exit status of a pair: 0 pass, 1 fail, 3 not a gate verdict, 5 inconclusive, 6 harness difference, 8 A/A passed. A run that is not
 * a gate verdict (restricted, short, not on mains, incomplete, no A/A reference) exits 3 whatever its numbers say; its
 * table still shows them. Two byte-identical archives cannot differ in speed: when such a pair fails or is
 * inconclusive, the difference comes from the harness or the machine and is reported as that (exit 6), never as
 * "slower" and never as a pass.
 */
export function pairExit(verdict, validityReasons, sameBytes = false, isAA = false) {
  if (verdict === 'invalid' || validityReasons.length) return 3;
  if (sameBytes && (verdict === 'fail' || verdict === 'inconclusive')) return 6;
  if (verdict === 'fail') return 1;
  if (verdict === 'pass') return isAA ? 8 : 0;
  return 5;
}
/** The verdict word recorded in a pair result. */
export const pairWord = (verdict, validityReasons, sameBytes = false) => {
  if (verdict === 'invalid' || validityReasons.length) return 'not-a-gate-verdict';
  if (sameBytes && (verdict === 'fail' || verdict === 'inconclusive')) return 'harness-difference';
  return verdict;
};

// ------------------------------------------------------------------------------------------------ interleaving
/**
 * The scenario files, each started as its own Vitest run (a "unit"). Control and candidate alternate unit by unit,
 * not session by session: on 2026-12-16 a two-minute stretch in which modal-20, select-1000 and datatable-200x8 ran
 * 13 to 18 % faster fell on two consecutive whole-session control runs (order C,K / K,C / C,K) and failed a pair of
 * byte-identical archives. A unit lasts seconds, so such a stretch now covers units of both sides.
 */
export const UNITS = Object.freeze({
  'mount.perf.jsx': ['mount-button-500', 'mount-input-200', 'mount-checkbox-200', 'mount-select-closed-100', 'icon-300x30', 'text-2000-plain', 'text-2000-markup'],
  'select.perf.jsx': ['select-1000'],
  'datatable.perf.jsx': ['datatable-200x8'],
  'modal.perf.jsx': ['modal-20'],
  'styles.perf.jsx': ['stylesheet-2000', 'look-switch-2000'],
});
/** The units that hold at least one of `scenarios`, in declaration order. */
export const unitsFor = (scenarios) => Object.keys(UNITS).filter((u) => UNITS[u].some((s) => scenarios.includes(s)));
/**
 * Order of the two sides for unit `u` (0-based) of round `round` (1-based): ABBA within a round and from round to
 * round, so a linear drift cancels and no side runs more than two units in a row.
 */
export const unitOrder = (round, u) => ((round + u) % 2 === 1 ? ['control', 'candidate'] : ['candidate', 'control']);

// ------------------------------------------------------------------------------------------------ stored pair results
/** Schema of pair results. 3: records carry their unit run's session id; units, power log and third-party digest. */
export const SCHEMA = 3;
const HEX64 = /^[0-9a-f]{64}$/;
const HEX40 = /^[0-9a-f]{40}$/;
const isIso = (x) => typeof x === 'string' && !Number.isNaN(Date.parse(x));
export const unitName = (unit) => unit.replace(/\.perf\.jsx$/, '');
/** The unit runs of one round, in the order run.mjs runs them. */
export const expectedUnits = (round, scenarios = SCENARIOS) => unitsFor(scenarios).flatMap((unit, u) => unitOrder(round, u).map((side) => ({ side, round, unit })));
/** The power log a pair writes: start, before and after every unit run, end. */
export const expectedPowerLabels = (units) => ['start', ...units.flatMap((x) => [`before ${x.side} round ${x.round} ${unitName(x.unit)}`, `after ${x.side} round ${x.round} ${unitName(x.unit)}`]), 'end'];

const stable = (v) => (v && typeof v === 'object'
  ? (Array.isArray(v) ? `[${v.map(stable).join(',')}]` : `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`)
  : JSON.stringify(v));
/** sha256 of a third-party projection (thirdParty()), recorded per side. */
export const thirdPartyDigest = (projection) => createHash('sha256').update(stable(projection)).digest('hex');

/**
 * Validates a stored pair result as a whole and judges its records again with these rules. Nothing in it is taken on
 * trust (review m0-part2c findings 9 and 10): the rounds of each attempt are derived from the settings, every unit
 * run is listed in the prescribed order with a distinct session id, every record belongs to the unit run that names
 * its session, side and round, the power log has a reading before and after every unit run, both sides carry a full
 * install receipt (archive, manifest, fresh project, lockfile, verify-install, third-party digest), the browser is
 * identified, the stopping rule held, and the recorded verdicts and medians equal the ones recomputed here.
 * Returns { problems, verdict (pairVerdict, or null), reasons (recomputed not-a-gate reasons), identical }.
 */
export function validatePairResult(doc) {
  const problems = [];
  const out = (verdict = null, reasons = [], identical = false) => ({ problems, verdict, reasons, identical });
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) { problems.push('not a JSON object'); return out(); }
  if (doc.tool !== 'perf' || doc.mode !== 'pair') { problems.push('not a perf pair result'); return out(); }
  if (doc.schema !== SCHEMA) { problems.push(`schema ${JSON.stringify(doc.schema ?? null)}: written before the repair of review m0-part2c (records without session ids, no unit list or third-party digest); it cannot be validated, measure again`); return out(); }
  const st = doc.settings ?? {};
  for (const k of ['runs', 'warmups', 'rounds']) if (!Number.isInteger(st[k]) || st[k] < (k === 'warmups' ? 0 : 1)) problems.push(`settings.${k} ${JSON.stringify(st[k])} is not a count`);
  if (!Array.isArray(st.only) || st.only.some((x) => !SCENARIOS.includes(x))) problems.push('settings.only is not a list of known scenarios');
  if (problems.length) return out();
  if (st.runs % st.rounds) { problems.push(`settings.runs ${st.runs} is not divisible by settings.rounds ${st.rounds}`); return out(); }
  if (st.entry !== undefined || (doc.entry && doc.entry !== 'compatible')) problems.push(`entry ${JSON.stringify(doc.entry)}: only the compatible public entries are measured`);
  const scenarios = st.only.length ? SCENARIOS.filter((x) => st.only.includes(x)) : SCENARIOS;
  const per = st.runs / st.rounds;
  const staticReasons = gateValidity({ settings: st, power: ['AC Power'] });
  const maxAttempts = staticReasons.length ? 1 : PRESCRIBED.attempts;
  const attempts = Array.isArray(doc.attempts) ? doc.attempts : [];
  if (!attempts.length || attempts.length > maxAttempts) { problems.push(`${attempts.length} attempts; 1 to ${maxAttempts} expected`); return out(); }

  // Units, sessions and records, attempt by attempt.
  const allUnits = [];
  const sessions = new Set();
  let lastStart = 0;
  attempts.forEach((a, i) => {
    const rounds = Array.from({ length: st.rounds }, (_, r) => i * st.rounds + r + 1);
    if (JSON.stringify(a?.rounds) !== JSON.stringify(rounds)) problems.push(`attempt ${i + 1}: rounds ${JSON.stringify(a?.rounds)}, expected ${JSON.stringify(rounds)}`);
    const want = rounds.flatMap((r) => expectedUnits(r, scenarios));
    const got = Array.isArray(a?.units) ? a.units : [];
    if (got.length !== want.length) problems.push(`attempt ${i + 1}: ${got.length} unit runs, expected ${want.length}`);
    const bySession = new Map();
    want.forEach((w, k) => {
      const u = got[k];
      if (!u || u.side !== w.side || u.round !== w.round || u.unit !== w.unit) { problems.push(`attempt ${i + 1} unit run ${k}: ${u ? `${u.side} round ${u.round} ${u.unit}` : 'missing'}, expected ${w.side} round ${w.round} ${w.unit}`); return; }
      if (typeof u.session !== 'string' || u.session.length < 8 || sessions.has(u.session)) problems.push(`attempt ${i + 1} unit run ${k}: session id ${JSON.stringify(u.session)} missing or repeated`);
      sessions.add(u.session);
      const t = Date.parse(u.startedAt);
      if (!isIso(u.startedAt) || t < lastStart) problems.push(`attempt ${i + 1} unit run ${k}: start ${JSON.stringify(u.startedAt)} missing or out of order`);
      else lastStart = t;
      if (!(typeof u.seconds === 'number' && u.seconds > 0)) problems.push(`attempt ${i + 1} unit run ${k}: duration ${JSON.stringify(u.seconds)}`);
      bySession.set(u.session, u);
      allUnits.push(u);
    });
    for (const side of ['control', 'candidate']) {
      const recs = a?.records?.[side];
      const p = validateRecords(recs, { side, rounds, warmups: st.warmups, perRound: per, scenarios });
      problems.push(...p.slice(0, 10).map((x) => `attempt ${i + 1}: ${x}`));
      if (Array.isArray(recs)) {
        let bad = 0;
        for (const rec of recs) {
          const u = bySession.get(rec?.session);
          if (!u || u.side !== rec.side || u.round !== rec.round || !UNITS[u.unit]?.includes(rec.scenario)) bad++;
        }
        if (bad) problems.push(`attempt ${i + 1}: ${bad} ${side} records do not belong to the unit run their session id names`);
      }
    }
  });

  // Power chronology.
  const log = Array.isArray(doc.power?.log) ? doc.power.log : [];
  const labels = expectedPowerLabels(allUnits);
  if (log.length !== labels.length) problems.push(`power log has ${log.length} readings, expected ${labels.length} (start, before and after every unit run, end)`);
  let lastAt = 0;
  log.forEach((p, k) => {
    if (p?.when !== labels[k]) { if (k < labels.length) problems.push(`power reading ${k} is "${p?.when}", expected "${labels[k]}"`); return; }
    const t = Date.parse(p.at);
    if (!isIso(p.at) || t < lastAt) problems.push(`power reading ${k} (${p.when}): time ${JSON.stringify(p.at)} missing or out of order`);
    else lastAt = t;
  });
  const readings = log.map((p) => p?.power ?? null);
  if (JSON.stringify(doc.power?.readings) !== JSON.stringify(readings)) problems.push('power.readings differs from the power log');

  // Install receipts and provenance.
  for (const side of ['control', 'candidate']) {
    const x = doc[side] ?? {};
    const w = (m) => problems.push(`${side}: ${m}`);
    if (typeof x.archive?.file !== 'string' || !HEX64.test(x.archive?.sha256 ?? '') || !(x.archive?.bytes > 0)) w('archive file, sha256 or size missing');
    if (!x.manifest || typeof x.manifest.file !== 'string' || !HEX64.test(x.manifest.sha256 ?? '') || !HEX40.test(x.manifest.sha ?? '') || x.manifest.sha8 !== x.manifest.sha?.slice(0, 8)) w('pack manifest receipt missing or malformed');
    if (typeof x.project !== 'string' || !x.project) w('project directory missing');
    if (x.fresh !== true || !isIso(x.installedAt)) w('not installed fresh for this pair');
    if (!HEX64.test(x.lockSha256 ?? '')) w('lockfile hash missing');
    if (x.verifyInstall?.ok !== true || x.verifyInstall?.tool !== 'verify-install.mjs') w('no passing verify-install.mjs receipt');
    if (!HEX64.test(x.thirdPartyDigest ?? '')) w('third-party digest missing');
  }
  if (doc.control?.project && doc.control.project === doc.candidate?.project) problems.push('both sides name the same project directory');
  if (doc.control?.thirdPartyDigest !== doc.candidate?.thirdPartyDigest) problems.push('the two sides resolved different third-party packages');
  // One time window (review m0-part2d-a finding 17): power 'start' <= both installs <= measured <= first unit run;
  // every unit run starts between its own before and after power readings and lasts no longer than that interval;
  // the final identity check lies between the last unit run and 'end'. Moving one timestamp breaks the chain.
  if (!problems.length && log.length === labels.length) {
    const at = (k) => Date.parse(log[k].at);
    const tStart = at(0);
    const tEnd = at(log.length - 1);
    const tMeasured = Date.parse(doc.measured);
    if (!isIso(doc.measured)) problems.push('measured is not a time');
    for (const side of ['control', 'candidate']) {
      const t = Date.parse(doc[side]?.installedAt);
      if (!(t >= tStart && t <= tMeasured)) problems.push(`${side}: installed at ${doc[side]?.installedAt}, outside power start ${log[0].at} .. measured ${doc.measured}`);
    }
    allUnits.forEach((u, k) => {
      const before = at(1 + 2 * k);
      const after = at(2 + 2 * k);
      const t = Date.parse(u.startedAt);
      if (k === 0 && !(tMeasured <= before)) problems.push(`measured ${doc.measured} is after the first unit run's power reading ${log[1].at}`);
      if (!(t >= before && t <= after)) problems.push(`unit run ${k} (${u.side} round ${u.round} ${u.unit}) started at ${u.startedAt}, outside its power readings ${log[1 + 2 * k].at} .. ${log[2 + 2 * k].at}`);
      if (!(u.seconds * 1000 <= after - before + 1000)) problems.push(`unit run ${k} lasted ${u.seconds} s, longer than its power readings allow`);
    });
    const fc = doc.finalIdentityCheck;
    const tLastAfter = at(log.length - 2);
    if (fc?.ok !== true || !isIso(fc?.checkedAt)) problems.push('no final identity check after the last unit run');
    else if (!(Date.parse(fc.checkedAt) >= tLastAfter && Date.parse(fc.checkedAt) <= tEnd)) problems.push(`final identity check at ${fc.checkedAt}, outside the last unit run .. end`);
  }
  const f = doc.facts ?? {};
  if (!f.chromium || typeof f.chromium.revision !== 'string' || !f.chromium.revision || typeof f.chromium.browserVersion !== 'string' || !f.chromium.browserVersion) problems.push('browser identity missing');
  if (typeof f.node !== 'string' || typeof f.cpu !== 'string' || !Number.isInteger(f.cores)) problems.push('machine identity (node, cpu, cores) missing');
  if (!HEX64.test(doc.tool_fingerprint ?? '')) problems.push('tool fingerprint missing');
  if (problems.length) return out();

  // Judge again and compare with what the file says.
  const identical = doc.control.archive.sha256 === doc.candidate.archive.sha256;
  if (doc.identicalBytes !== identical) problems.push(`identicalBytes ${doc.identicalBytes}, the archives say ${identical}`);
  const kind = pairKind(doc.control, doc.candidate);
  if (doc.pair?.kind !== kind) problems.push(`pair kind "${doc.pair?.kind}", the receipts say "${kind}"`);
  const v = pairVerdict(attempts.map((a) => a.records), scenarios);
  const judged = v.attempts.map((j) => j.verdict);
  judged.slice(0, -1).forEach((j, i) => { if (j !== 'inconclusive') problems.push(`attempt ${i + 1} was ${j}, yet the run went on`); });
  const onMains = readings.every((r) => r === 'AC Power');
  if (judged.at(-1) === 'inconclusive' && attempts.length < maxAttempts && onMains) problems.push(`the run stopped after an inconclusive attempt ${attempts.length} of ${maxAttempts}`);
  if (doc.measuredVerdict !== v.verdict) problems.push(`recorded verdict ${JSON.stringify(doc.measuredVerdict)}, recomputed ${v.verdict}`);
  if (JSON.stringify(doc.attemptVerdicts) !== JSON.stringify(judged)) problems.push(`recorded attempt verdicts ${JSON.stringify(doc.attemptVerdicts)}, recomputed ${JSON.stringify(judged)}`);
  const last = v.attempts.at(-1).metrics;
  const keys = metricKeys(scenarios);
  if (JSON.stringify(Object.keys(doc.metrics ?? {}).sort()) !== JSON.stringify(keys)) problems.push('recorded metric inventory differs from the manifest');
  for (const k of keys) {
    const m = doc.metrics?.[k];
    if (!m || m.control?.median !== last[k].control.median || m.candidate?.median !== last[k].candidate.median || m.verdict !== last[k].verdict) problems.push(`metric ${k}: recorded ${JSON.stringify([m?.control?.median, m?.candidate?.median, m?.verdict])}, recomputed ${JSON.stringify([last[k].control.median, last[k].candidate.median, last[k].verdict])}`);
  }
  const reasons = gateValidity({ settings: st, power: readings });
  // A control/candidate pair needs a passing A/A reference (review m0-part2d-a finding 17): eligibility is derived from
  // the receipt, never taken from the gate flag. The referenced A/A file is not read here (a replay does not validate
  // the A/A chain); the receipt must at least name it by hash, precede this pair and carry no problems.
  if (kind.startsWith('A/A')) {
    if (doc.aaReference !== 'this pair is an A/A') problems.push('an A/A pair must say it is its own reference');
  } else {
    const ref = doc.aaReference;
    const ok = ref && typeof ref === 'object' && typeof ref.file === 'string' && HEX64.test(ref.sha256 ?? '') && isIso(ref.measured)
      && Array.isArray(ref.problems) && !ref.problems.length && Date.parse(ref.measured) <= Date.parse(doc.measured)
      && (Date.parse(doc.measured) - Date.parse(ref.measured)) / 3.6e6 <= AA_MAX_AGE_H;
    if (!ok) reasons.push('no passing A/A reference');
  }
  const recorded = Array.isArray(doc.notAGateVerdict) ? doc.notAGateVerdict : null;
  if (!recorded) problems.push('notAGateVerdict missing');
  else for (const r of reasons) if (!recorded.some((x) => x === r || x.startsWith(`${r}:`))) problems.push(`reason "${r}" missing from notAGateVerdict`);
  const all = recorded ?? reasons;
  if (doc.gate !== (!all.length && v.verdict !== 'invalid')) problems.push(`gate ${JSON.stringify(doc.gate)} does not follow from the reasons and the verdict`);
  if (doc.verdict !== pairWord(v.verdict, all, identical)) problems.push(`verdict ${JSON.stringify(doc.verdict)}, recomputed ${pairWord(v.verdict, all, identical)}`);
  return out(v, all, identical);
}

// ------------------------------------------------------------------------------------------------ A/A reference
/** How long an A/A reference stays valid for a pair (hours). A day of the same tool, browser and machine. */
export const AA_MAX_AGE_H = 24;
/**
 * Problems of an A/A result offered as the reference of a control/candidate pair (empty: usable). It is validated as
 * a complete pair result first (validatePairResult: attempts, rounds, unit runs and sessions, every sample, power log,
 * both install receipts, browser identity, recomputed verdicts); then it must be the same archive on both sides
 * (same bytes and same provenance), two distinct fresh projects, a passing gate verdict, the control's bytes, the same
 * tool fingerprint, browser, Node and CPU as now, measured at most AA_MAX_AGE_H hours before.
 *   ctx: { controlSha256, fingerprint, facts, now: Date }
 */
export function validateAaReference(doc, ctx) {
  const { problems, verdict, reasons } = validatePairResult(doc);
  if (problems.length) return problems;
  const p = [];
  if (!doc.pair.kind.startsWith('A/A')) p.push(`it is not an A/A (${doc.pair.kind})`);
  if (verdict.verdict !== 'pass' || doc.verdict !== 'pass' || doc.gate !== true || reasons.length) p.push(`verdict ${doc.verdict} (recomputed ${verdict.verdict}), gate ${doc.gate}: an A/A reference must be a passing gate verdict`);
  if (doc.control.archive.sha256 !== ctx.controlSha256) p.push(`it measured archive ${doc.control.archive.sha256}, the control is ${ctx.controlSha256}`);
  if (doc.tool_fingerprint !== ctx.fingerprint) p.push(`tool fingerprint ${doc.tool_fingerprint}, now ${ctx.fingerprint}`);
  for (const k of ['node', 'cpu', 'cores']) if (JSON.stringify(doc.facts[k]) !== JSON.stringify(ctx.facts?.[k])) p.push(`${k} ${JSON.stringify(doc.facts[k])}, now ${JSON.stringify(ctx.facts?.[k])}`);
  if (!ctx.facts?.chromium?.revision) p.push('the browser of this run is not identified');
  else if (stable(doc.facts.chromium) !== stable(ctx.facts.chromium)) p.push('another browser build');
  const age = (ctx.now - new Date(doc.measured)) / 3.6e6;
  if (!isIso(doc.measured) || !Number.isFinite(age) || age < 0 || age > AA_MAX_AGE_H) p.push(`measured ${doc.measured}, more than ${AA_MAX_AGE_H} h before (or not a date, or in the future)`);
  return p;
}

// ------------------------------------------------------------------------------------------------ machine load
/**
 * Summary of the load samples taken while one unit ran: 1-minute load average and the CPU share of processes outside
 * the benchmark's own process tree (`ps`, percent of one core, summed). Recorded, not gated: see the plan for why no
 * threshold is set yet.
 */
export function loadSummary(samples) {
  const f = samples.map((x) => x.foreignCpu).filter(Number.isFinite);
  const l = samples.map((x) => x.load1).filter(Number.isFinite);
  const mean = (a) => (a.length ? r3(a.reduce((x, y) => x + y, 0) / a.length) : null);
  return { samples: samples.length, load1Mean: mean(l), load1Max: l.length ? Math.max(...l) : null, foreignCpuMean: mean(f), foreignCpuMax: f.length ? Math.max(...f) : null };
}

// ------------------------------------------------------------------------------------------------ provenance
/**
 * Third-party resolutions of a package-lock.json document: every entry but the root and the archive's own entry,
 * including packages nested under the archive (node_modules/<pkg>/node_modules/..., review m0-part2c finding 11).
 */
export function thirdParty(lock, pkg = '@rankingcoach/vanguard') {
  return Object.fromEntries(Object.entries(lock?.packages ?? {})
    .filter(([p]) => p && p !== `node_modules/${pkg}`)
    .map(([p, v]) => [p, { version: v.version ?? null, integrity: v.integrity ?? null, resolved: v.resolved ?? null, link: v.link ?? false }])
    .sort(([a], [b]) => a.localeCompare(b)));
}
/** Differences between two third-party sets (path present on one side, other version, integrity, resolved location or link). */
export function thirdPartyDiff(a, b) {
  const out = [];
  for (const p of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[p];
    const y = b[p];
    if (!x) out.push(`candidate only: ${p}@${y.version}`);
    else if (!y) out.push(`control only: ${p}@${x.version}`);
    else if (x.version !== y.version || x.integrity !== y.integrity || x.resolved !== y.resolved || x.link !== y.link) out.push(`${p}: control ${x.version} ${x.integrity} ${x.resolved}, candidate ${y.version} ${y.integrity} ${y.resolved}`);
  }
  return out.sort();
}
/** How the two archives relate: identical bytes with distinct provenance is a valid pair (M0), and is said so. */
export const sameBytes = (control, candidate) => control.archive.sha256 === candidate.archive.sha256;
export function pairKind(control, candidate) {
  const sameBytes = control.archive.sha256 === candidate.archive.sha256;
  const sameProvenance = (control.manifest?.sha ?? null) === (candidate.manifest?.sha ?? null) && control.archive.file === candidate.archive.file;
  if (sameBytes && sameProvenance) return 'A/A: the same archive on both sides, two installs';
  if (sameBytes) return `byte-identical archives with distinct provenance (control ${control.manifest?.sha8}, candidate ${candidate.manifest?.sha8})`;
  return 'distinct archives';
}

// ------------------------------------------------------------------------------------------------ stored results
/**
 * Problems of a stored single or repeat result used as --check baseline or --from result (empty: usable). A pair
 * result, an empty object, another tool's file, a restricted or short run, a missing or extra metric, a non-finite
 * median: each is a problem. Schema 1 (before the repair) is accepted when it meets the same conditions.
 */
export function validateStored(doc) {
  const problems = [];
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return ['not a JSON object'];
  if (doc.tool !== 'perf') return [`tool is ${JSON.stringify(doc.tool ?? null)}, not "perf"`];
  if (![1, 2, 3].includes(doc.schema)) problems.push(`schema ${JSON.stringify(doc.schema ?? null)} is not 1, 2 or 3`);
  if (!['single', 'repeat'].includes(doc.mode)) problems.push(`mode ${JSON.stringify(doc.mode ?? null)}: only a single or repeat result can be compared with (a pair is judged with --from <pair.json>)`);
  const s = doc.settings ?? {};
  if (s.only?.length) problems.push(`restricted with only=${s.only.join(',')}`);
  if (s.runs !== PRESCRIBED.runs || s.warmups !== PRESCRIBED.warmups) problems.push(`runs ${s.runs} and warm-ups ${s.warmups}, prescribed ${PRESCRIBED.runs} and ${PRESCRIBED.warmups}`);
  if (doc.verdict === 'invalid') problems.push('marked invalid');
  const metrics = doc.metrics && typeof doc.metrics === 'object' ? doc.metrics : {};
  const want = metricKeys();
  for (const k of want) {
    const m = metrics[k];
    if (!m) problems.push(`metric ${k} missing`);
    else if (typeof m.median !== 'number' || !Number.isFinite(m.median)) problems.push(`metric ${k}: median ${JSON.stringify(m.median)} is not a finite number`);
    else if (!Number.isInteger(m.runs) || m.runs < PRESCRIBED.runs) problems.push(`metric ${k}: ${m.runs} measured runs, at least ${PRESCRIBED.runs} expected`);
    else if (kindOf(k) === 'count' && !(typeof m.max === 'number' && Number.isFinite(m.max))) problems.push(`metric ${k}: a count without its maximum`);
  }
  for (const k of Object.keys(metrics)) if (!want.includes(k)) problems.push(`metric ${k} is not in the manifest`);
  return problems;
}

/**
 * Diagnostic comparison of a current single result with a stored one (never a gate verdict: machine state moves
 * single-session numbers by more than the tolerance). Inventories must be exact; a metric on one side only is worse.
 * Returns { rows, worse }.
 */
export function compareStored(current, baseline) {
  const rows = [];
  const worse = [];
  for (const key of [...new Set([...Object.keys(baseline), ...Object.keys(current)])].sort()) {
    const b = baseline[key];
    const c = current[key];
    if (!b || !c) { worse.push(key); rows.push({ metric: key, baseline: b ? b.median : 'missing', current: c ? c.median : 'missing', change: '', check: 'FAIL (one side only)' }); continue; }
    const gate = gateOf(key);
    let check = 'ok';
    if (gate === 'none') check = 'info';
    else if (c.median > limitFor(key, b.median) + 1e-9) check = 'WORSE';
    // A count gates its maximum too, as in the pair (review m0-part2c finding 35); a count without a maximum is worse.
    else if (gate === 'abs' && !(Number.isFinite(b.max) && Number.isFinite(c.max) && c.max <= b.max)) check = 'WORSE';
    if (check === 'WORSE') worse.push(key);
    rows.push({ metric: key, baseline: b.median, current: c.median, change: b.median ? `${(((c.median - b.median) / b.median) * 100).toFixed(1)} %` : '', check });
  }
  return { rows, worse };
}
