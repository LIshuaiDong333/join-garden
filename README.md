# Join Garden

A visual SQL playground that joins a table of plants to a table of garden beds. Switch join types, trace an output row to its source records, or edit both tables and see the result.

[Open the live demo](https://lishuaidong333.github.io/join-garden/)

![Join Garden displaying highlighted source rows and the matching result in the allotment example](preview.png)

## Take a tour

1. Open `index.html` in a modern browser. All assets are local, so the playground also works offline.
2. In **The allotment**, switch from **Inner** to **Full**. The unmatched Sorrel plant and North border bed now appear, each with a NULL on the missing side.
3. Select any result row to highlight its contributing input rows. Try **Duplicate keys** to see how two records on each side produce four matching pairs.
4. Use **Edit tables** to enter your own data. Each row is a JSON pair such as `["Basil", "A1"]` or `["Moss", null]`. Edits last for the current page session.

## Model

The predicate is `p.bed_id = b.bed_id` on case-sensitive text keys. NULL keys never match, including two NULLs. Duplicate matches retain their multiplicity. The result uses a deterministic display order: left rows in input order, matches in right input order, followed by any preserved right-only rows. A database query needs an explicit `ORDER BY` to guarantee ordering.

The controls, table highlights, and explanations use the same dependency-free model in `join.js`. Run the model tests with Node.js 18 or later:

```sh
node --test join.test.js
```
