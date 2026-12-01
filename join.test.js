"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {join, parseRows, comparePlans, nursery} = require("./join.js");
const l = [["Basil", "A"], ["Sorrel", "C"]];
const r = [["Bed 1", "A"], ["Bed 2", "B"]];
const pair = (left, right) => ({left, right});

test("inner joins return only matched pairs", () => {
  assert.deepEqual(join(l, r, "inner"), [pair(0, 0)]);
});
test("left joins preserve unmatched left input", () => {
  assert.deepEqual(join(l, r, "left"), [pair(0, 0), pair(1, null)]);
});
test("right joins preserve unmatched right input", () => {
  assert.deepEqual(join(l, r, "right"), [pair(0, 0), pair(null, 1)]);
});
test("full joins preserve unmatched rows on both sides", () => {
  assert.deepEqual(join(l, r, "full"), [pair(0, 0), pair(1, null), pair(null, 1)]);
});
test("duplicates produce one result per matching pair", () => {
  const rows = [["Mint", "H"], ["Sage", "H"]];
  assert.deepEqual(join(rows, rows, "full"), [pair(0, 0), pair(0, 1), pair(1, 0), pair(1, 1)]);
});
test("NULL never matches NULL; empty text still matches", () => {
  const rows = [["Moss", null], ["Aster", ""]];
  assert.deepEqual(join(rows, rows, "inner"), [pair(1, 1)]);
  assert.deepEqual(join(rows, rows, "full"), [pair(0, null), pair(1, 1), pair(null, 0)]);
});
test("empty input is handled on either side", () => {
  assert.deepEqual(join(l, [], "right"), []);
  assert.deepEqual(join([], r, "left"), []);
  assert.deepEqual(join([], [], "full"), []);
  assert.deepEqual(join([], r, "full"), [pair(null, 0), pair(null, 1)]);
  assert.deepEqual(join(l, [], "full"), [pair(0, null), pair(1, null)]);
});
test("text keys compare case-sensitively", () => {
  assert.deepEqual(join([["Sage", "a"]], [["Bed", "A"]], "inner"), []);
});
test("table editor validates the row contract and accepts empty input arrays", () => {
  assert.deepEqual(parseRows("[]", "plants"), []);
  assert.deepEqual(parseRows('[["A",null],["B",""]]', "plants"), [["A", null], ["B", ""]]);
  for (const bad of ['{}','[[]]','[["",null]]','[["x",1]]','[["a","b","c"]]','[1]','oops']) {
    assert.throws(() => parseRows(bad, "plants"), /plants/);
  }
  assert.throws(() => parseRows(JSON.stringify(Array(41).fill(["A", null])), "plants"), /40/);
});

test("both plans match an independently padded SQL pair set on 676 small joins", () => {
  const keys = [null, "", "G"];
  const cases = [[], ...keys.map(x => [x]), ...keys.flatMap(x => keys.map(y => [x, y]))];
  for (const a of cases) for (const b of cases) for (const mode of ["inner", "left", "right", "full"]) {
    const left = a.map(k => ["Plant", k]);
    const right = b.map(k => ["Bed", k]);
    const expected = [];
    for (const [i, key] of a.entries()) {
      for (const [j, other] of b.entries()) if (key !== null && key === other) expected.push(pair(i, j));
      if (["left", "full"].includes(mode) && (key === null || !b.includes(key))) expected.push(pair(i, null));
    }
    if (["right", "full"].includes(mode)) {
      for (const [j, key] of b.entries()) if (key === null || !a.includes(key)) expected.push(pair(null, j));
    }
    const report = comparePlans(left, right, mode);
    assert.equal(report.equivalent, true);
    for (const plan of [report.nested, report.hash]) assert.deepEqual(plan.rows, expected);
    assert.equal(report.nested.counts.pairChecks, a.length * b.length);
    assert.equal(report.hash.counts.buildEntries, b.filter(k => k !== null).length);
    assert.equal(report.hash.counts.probes, a.filter(k => k !== null).length);
  }
});

test("key skew changes match fanout even when hash probes stay constant", () => {
  for (const n of [4, 8, 16, 32, 40]) {
    const run = skew => {
      const {plants, beds} = nursery(n, skew);
      return comparePlans(plants, beds, "inner");
    };
    const unique = run(false), hot = run(true);
    assert.equal(unique.nested.counts.pairChecks, n * n);
    assert.equal(unique.hash.counts.matches, n);
    assert.equal(hot.hash.counts.buckets, n / 2 + 1);
    assert.equal(hot.hash.counts.matches, (n / 2) ** 2 + n / 2);
    assert.equal(hot.hash.counts.probes, unique.hash.counts.probes);
    assert.ok(hot.equivalent);
  }
  assert.throws(() => nursery(41, true), /40/);
});

test("arbitrary text keys behave as data and inputs are preserved", () => {
  const rows = Object.freeze(["__proto__", "constructor", "", null].map(k => Object.freeze(["X", k])));
  const plan = comparePlans(rows, rows, "full");
  assert.equal(plan.hash.counts.matches, 3);
  assert.deepEqual(plan.hash.rows.slice(-2), [pair(3, null), pair(null, 3)]);
  assert.ok(plan.equivalent);
});
