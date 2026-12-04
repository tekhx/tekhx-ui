/* A small unified diff (LCS on lines, 3 lines of context) — enough to show what
   changed between a local copy and the registry without a dependency. */

export function diffLines(a, b) {
  const A = a.split("\n");
  const B = b.split("\n");
  /* Trim the common head and tail so the LCS table stays small. */
  let head = 0;
  while (head < A.length && head < B.length && A[head] === B[head]) head++;
  let tail = 0;
  while (tail < A.length - head && tail < B.length - head && A[A.length - 1 - tail] === B[B.length - 1 - tail]) tail++;
  const a2 = A.slice(head, A.length - tail);
  const b2 = B.slice(head, B.length - tail);
  const n = a2.length;
  const m = b2.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a2[i] === b2[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ops = A.slice(0, head).map((l) => [" ", l]);
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a2[i] === b2[j]) { ops.push([" ", a2[i]]); i++; j++; }
    else if (i < n && (j >= m || dp[i + 1][j] >= dp[i][j + 1])) { ops.push(["-", a2[i]]); i++; }
    else { ops.push(["+", b2[j]]); j++; }
  }
  for (const l of A.slice(A.length - tail)) ops.push([" ", l]);
  return ops;
}

/** Hunks with `context` lines around each change. Returns [] when identical. */
export function unifiedDiff(local, remote, context = 3) {
  const ops = diffLines(local, remote);
  const changed = ops.map((o, k) => (o[0] !== " " ? k : -1)).filter((k) => k >= 0);
  if (!changed.length) return [];
  const hunks = [];
  let start = Math.max(0, changed[0] - context);
  let end = Math.min(ops.length - 1, changed[0] + context);
  for (const k of changed.slice(1)) {
    if (k - context <= end + 1) end = Math.min(ops.length - 1, k + context);
    else { hunks.push([start, end]); start = Math.max(0, k - context); end = Math.min(ops.length - 1, k + context); }
  }
  hunks.push([start, end]);
  return hunks.map(([s, e]) => {
    let la = 1;
    let lb = 1;
    for (let k = 0; k < s; k++) { if (ops[k][0] !== "+") la++; if (ops[k][0] !== "-") lb++; }
    const body = ops.slice(s, e + 1);
    const ca = body.filter((o) => o[0] !== "+").length;
    const cb = body.filter((o) => o[0] !== "-").length;
    return { header: `@@ -${la},${ca} +${lb},${cb} @@`, lines: body };
  });
}
