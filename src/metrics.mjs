import { cmpRat } from './rational.mjs';

export const TOP_N = 20;
const poolCompare = (a, b) => a.pool_address < b.pool_address ? -1 : a.pool_address > b.pool_address ? 1 : 0;

export function valueSort(records, field) {
  return [...records].sort((a, b) => cmpRat(b[field], a[field]) || poolCompare(a, b));
}

export function avgRanks(records, field) {
  const sorted = valueSort(records, field);
  const ranks = new Map();
  let i = 0;
  while (i < sorted.length) {
    let j = i + 1;
    while (j < sorted.length && cmpRat(sorted[i][field], sorted[j][field]) === 0) j++;
    const rank = ((i + 1) + j) / 2;
    for (let k = i; k < j; k++) ranks.set(sorted[k].pool_address, rank);
    i = j;
  }
  return ranks;
}

function pearson(xs, ys) {
  const n = xs.length;
  if (n < 2) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i] - mx, b = ys[i] - my;
    num += a * b; dx += a * a; dy += b * b;
  }
  return dx > 0 && dy > 0 ? num / Math.sqrt(dx * dy) : null;
}

export function cleanMetric(metric) {
  const out = { ...metric };
  for (const k of Object.keys(out)) {
    if (typeof out[k] === 'number' && !Number.isInteger(out[k])) out[k] = Number(out[k].toFixed(12));
  }
  return out;
}

export function metricStats(records, xfield, yfield) {
  const n = records.length;
  const rx = avgRanks(records, xfield), ry = avgRanks(records, yfield);
  const xs = records.map(r => rx.get(r.pool_address));
  const ys = records.map(r => ry.get(r.pool_address));
  const rho = pearson(xs, ys);
  let c = 0, d = 0, tx = 0, ty = 0, tb = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const sx = cmpRat(records[i][xfield], records[j][xfield]);
    const sy = cmpRat(records[i][yfield], records[j][yfield]);
    if (sx === 0 && sy === 0) { tb++; continue; }
    if (sx === 0) { tx++; continue; }
    if (sy === 0) { ty++; continue; }
    if (sx === sy) c++; else d++;
  }
  const n0 = n * (n - 1) / 2;
  const n1 = tx + tb, n2 = ty + tb;
  const kd = Math.sqrt((n0 - n1) * (n0 - n2));
  const tau = kd > 0 ? (c - d) / kd : null;
  const invDen = c + d;
  let topX = [], topY = [], overlap = null, jaccard = null, tieX = false, tieY = false;
  if (n >= TOP_N) {
    const sx = valueSort(records, xfield), sy = valueSort(records, yfield);
    topX = sx.slice(0, TOP_N).map(r => r.pool_address);
    topY = sy.slice(0, TOP_N).map(r => r.pool_address);
    const setX = new Set(topX), setY = new Set(topY);
    const inter = [...setX].filter(x => setY.has(x)).length;
    overlap = inter / TOP_N;
    jaccard = inter / (setX.size + setY.size - inter);
    if (n > TOP_N) {
      tieX = cmpRat(sx[TOP_N - 1][xfield], sx[TOP_N][xfield]) === 0;
      tieY = cmpRat(sy[TOP_N - 1][yfield], sy[TOP_N][yfield]) === 0;
    }
  }
  return cleanMetric({
    n,
    top20_overlap: overlap,
    top20_jaccard: jaccard,
    spearman_rho: rho,
    kendall_tau_b: tau,
    pairwise_inversion_rate: invDen ? d / invDen : null,
    pairwise_inversion_denominator: invDen,
    discordant_pairs: d,
    concordant_pairs: c,
    tie_x_only_pairs: tx,
    tie_y_only_pairs: ty,
    tied_both_pairs: tb,
    top20_boundary_tie_x: tieX,
    top20_boundary_tie_y: tieY,
    top20_x: topX,
    top20_y: topY
  });
}

export function mechanismStats(records) {
  let withinDen = 0, withinDisc = 0, crossDen = 0, crossDisc = 0;
  for (let i = 0; i < records.length; i++) for (let j = i + 1; j < records.length; j++) {
    const sx = cmpRat(records[i].B, records[j].B);
    const sy = cmpRat(records[i].C, records[j].C);
    if (sx === 0 || sy === 0) continue;
    const same = records[i].economic_config_signature === records[j].economic_config_signature;
    const discordant = sx !== sy;
    if (same) { withinDen++; if (discordant) withinDisc++; }
    else { crossDen++; if (discordant) crossDisc++; }
  }
  const within = withinDen ? withinDisc / withinDen : null;
  const cross = crossDen ? crossDisc / crossDen : null;
  return {
    within_config_pairs: withinDen,
    within_config_inversion_rate: within == null ? null : Number(within.toFixed(12)),
    cross_config_pairs: crossDen,
    cross_config_inversion_rate: cross == null ? null : Number(cross.toFixed(12)),
    cross_minus_within: within == null || cross == null ? null : Number((cross - within).toFixed(12))
  };
}

export function ordinalRanks(records, field) {
  const sorted = valueSort(records, field);
  return new Map(sorted.map((r, i) => [r.pool_address, i + 1]));
}
