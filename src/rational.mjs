function absBig(x) { return x < 0n ? -x : x; }
function gcd(a, b) {
  a = absBig(a); b = absBig(b);
  while (b) { const t = a % b; a = b; b = t; }
  return a || 1n;
}
export function rat(n, d = 1n) {
  if (d === 0n) throw new Error('zero denominator');
  if (d < 0n) { n = -n; d = -d; }
  const g = gcd(n, d);
  return { n: n / g, d: d / g };
}
export function parseDecimal(value) {
  let s = String(value).trim();
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(s)) throw new Error(`bad decimal: ${value}`);
  let sign = 1n;
  if (s[0] === '-') { sign = -1n; s = s.slice(1); }
  else if (s[0] === '+') s = s.slice(1);
  const [whole, frac = ''] = s.split('.');
  const scale = 10n ** BigInt(frac.length);
  return rat(sign * (BigInt(whole) * scale + BigInt(frac || '0')), scale);
}
export function cmpRat(a, b) {
  const x = a.n * b.d, y = b.n * a.d;
  return x < y ? -1 : x > y ? 1 : 0;
}
