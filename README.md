# Join Garden

Run a nested-loop join and a hash join on the same two relations. Compare their work, change the key distribution, and trace each output pair back to its plant and bed records.

[Open the live demo](https://lishuaidong333.github.io/join-garden/) · [Project index](https://github.com/LIshuaiDong333)

![Join Garden comparing 1,024 pair checks with 32 hash probes on 32 plants and 32 beds sharing a hot key](preview.png)

## Take a tour

1. Open `index.html` in a modern browser. All assets are local, so the playground also works offline.
2. In **The allotment**, switch from **Inner** to **Full**. The unmatched Sorrel plant and North border bed now appear, each with a NULL on the missing side.
3. Select any result row to highlight its contributing input rows. Try **Duplicate keys** to see how two records on each side produce four matching pairs.
4. Use **Edit tables** to enter your own data. Each row is a JSON pair such as `["Basil", "A1"]` or `["Moss", null]`. Edits last for the current page session.

## Measure key skew

Choose **Nursery at scale**, set **Rows per table** to 32, and switch the key distribution.

| Distribution | Nested-loop pair checks | Hash build entries | Hash key probes | Matching pairs |
| --- | ---: | ---: | ---: | ---: |
| Unique keys | 1,024 | 32 | 32 | 32 |
| One shared hot key | 1,024 | 32 | 32 | 272 |

Sixteen plants and sixteen beds now share one key. They produce 256 pairs, and the sixteen remaining unique keys contribute one pair each. The hash plan still has to emit every match. Increase the size to 40 to get 420 matches on the same distribution.

### Withdraw one source row

Choose **The allotment** and **Full**, then omit bed B1 (Kitchen bed). Its two matching pairs disappear. The newly unmatched Basil and Thyme each gain a NULL-padded result. Output size stays at five even though four source-pair identities change. Switch to **Inner** to see both matches disappear without padding. [Try row withdrawal](https://lishuaidong333.github.io/join-garden/#row-withdrawal)

This project extension reruns the current join while temporarily withholding a single input. The comparison tracks original row indices on both sides, so two rows with the same label and key remain distinguishable. It reports the retained count and every lost and gained pair. The editor and the main result keep their original tables.

### How the counters work

The nested-loop plan evaluates the predicate once per candidate pair. The hash plan scans beds to build an in-memory map, adds one entry per non-NULL bed and looks up one bucket per non-NULL plant. Bucket entries preserve the original right-row indices, including duplicates. Both plans count emitted matches before outer padding, then compare the full ordered sequence of source pairs. Counts measure logical operations. Per-operation costs, memory pressure, spills, and hardware timing are outside this model.

## Model

The predicate is `p.bed_id = b.bed_id` on case-sensitive text keys. NULL keys never match, including two NULLs. Duplicate matches retain their multiplicity. The result uses a deterministic display order: left rows in input order, matches in right input order, followed by any preserved right-only rows. A database query needs an explicit `ORDER BY` to guarantee ordering.

The controls, table highlights, and explanations use the same dependency-free model in `join.js`. Run the model tests with Node.js 18 or later:

```sh
node --test join.test.js
```
