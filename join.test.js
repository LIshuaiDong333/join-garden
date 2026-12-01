"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {join, parseRows} = require("./join.js");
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
