/* The same small SQL model powers the browser and the Node regression suite. */
(function () {
  "use strict";

  const types = ["inner", "left", "right", "full"];

  function join(left, right, type) {
    if (!types.includes(type)) throw new RangeError("Unknown join type.");
    const output = [];
    const matchedRight = new Set();
    left.forEach(([, key], leftIndex) => {
      let matched = false;
      right.forEach(([, otherKey], rightIndex) => {
        if (key !== null && key === otherKey) {
          matched = true;
          matchedRight.add(rightIndex);
          output.push({left: leftIndex, right: rightIndex});
        }
      });
      if (!matched && (type === "left" || type === "full")) {
        output.push({left: leftIndex, right: null});
      }
    });
    if (type === "right" || type === "full") {
      right.forEach((_, rightIndex) => {
        if (!matchedRight.has(rightIndex)) output.push({left: null, right: rightIndex});
      });
    }
    return output;
  }

  function parseRows(text, table) {
    let rows;
    try { rows = JSON.parse(text); }
    catch { throw new Error(table + " must contain valid JSON."); }
    if (!Array.isArray(rows) || rows.length > 40) {
      throw new Error(table + " must be an array of up to 40 rows.");
    }
    rows.forEach((row, index) => {
      if (!Array.isArray(row) || row.length !== 2 || typeof row[0] !== "string" ||
          !row[0].trim() || !(row[1] === null || typeof row[1] === "string")) {
        throw new Error(table + " row " + (index + 1) + " needs [name, bed_id], with a text name and a text or null key.");
      }
    });
    return rows;
  }

  const api = {join, parseRows};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else globalThis.JoinGarden = api;
})();
