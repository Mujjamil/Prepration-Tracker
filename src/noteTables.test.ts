import assert from "node:assert/strict";
import test from "node:test";
import { parseNote } from "./noteTables";

test("keeps surrounding notes and parses common GPT table syntax", () => {
  assert.deepEqual(parseNote("Before\n| Interface | Use |\n| --- | :---: |\n| `List` | A \\| B |\n| Set | |\nAfter"), [
    "Before",
    { header: ["Interface", "Use"], alignment: ["left", "center"], rows: [["`List`", "A | B"], ["Set", ""]] },
    "After",
  ]);
});

test("accepts spreadsheet tabs and optional Markdown outer pipes", () => {
  assert.deepEqual(parseNote("Item\tQty\nPizza\t2\n\nItem | Qty\n--- | ---:\nPie | 1"), [
    { header: ["Item", "Qty"], alignment: [], rows: [["Pizza", "2"]] },
    "",
    { header: ["Item", "Qty"], alignment: ["left", "right"], rows: [["Pie", "1"]] },
  ]);
});

test("leaves prose, fenced code and unrecognized tables intact", () => {
  const text = "a || b\n\n~~~text\nA | B\n--- | ---\na | b\n~~~\nA | B\n---";
  assert.deepEqual(parseNote(text), [text]);
});
