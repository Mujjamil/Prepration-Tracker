import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildTracker,
  parseSource,
  reclassify,
  relocateTopic,
} from "./importer";
const example = `Data Analytics & Data Science Revision Tracker
Phase 1 – Foundations
1. SQL Basics
1.1 SELECT and WHERE
★

[ ]

1.2 GROUP BY and HAVING
[x]`;

test("acceptance example creates one ordered section in both progress modes", () => {
  const draft = parseSource(example);
  for (const keep of [true, false]) {
    const tracker = buildTracker(draft, keep);
    assert.equal(
      tracker.title,
      "Data Analytics & Data Science Revision Tracker",
    );
    assert.equal(tracker.phases.length, 1);
    assert.equal(tracker.phases[0].sections.length, 1);
    const section = tracker.phases[0].sections[0];
    assert.equal(tracker.lastSection, section.id);
    assert.equal(section.title, "1. SQL Basics");
    assert.deepEqual(
      section.topics.map((t) => [t.number, t.title, t.done, t.starred]),
      [
        ["1.1", "SELECT and WHERE", false, true],
        ["1.2", "GROUP BY and HAVING", keep, false],
      ],
    );
  }
  assert.equal(buildTracker(draft, false).id, buildTracker(draft, false).id);
});

test("flat files use a default hierarchy and filename or pasted fallback", () => {
  for (const [name, title] of [
    ["Cells.TXT", "Cells"],
    ["", "Untitled tracker"],
  ]) {
    const t = buildTracker(
      parseSource("Nucleus\r\nMitochondria\r\nCell wall", name),
      false,
    );
    assert.equal(t.title, title);
    assert.deepEqual(
      t.phases[0].sections[0].topics.map((t) => t.title),
      ["Nucleus", "Mitochondria", "Cell wall"],
    );
  }
});

test("Markdown headings, unicode boxes, notes, and repeated topics retain context", () => {
  const t = buildTracker(
    parseSource(
      "# Art history\n## Painting\n### Portraits\n- ☑ Light ⭐\n  Note: Check contrast\n### Landscapes\n- ☐ Light",
    ),
    true,
  );
  assert.equal(t.title, "Art history");
  assert.equal(t.phases[0].title, "Painting");
  const [a, b] = t.phases[0].sections;
  assert.equal(a.topics[0].title, b.topics[0].title);
  assert.notEqual(a.topics[0].id, b.topics[0].id);
  assert.equal(a.topics[0].done, true);
  assert.equal(a.topics[0].starred, true);
  assert.equal(a.topics[0].notes, "Check contrast");
  assert.equal(b.topics[0].done, false);
});

test("single-level numbered lists remain topics and indent preserves explanations", () => {
  const t = buildTracker(
    parseSource("1. First lesson\n   Includes an example.\n2) Second lesson"),
    false,
  );
  const topics = t.phases[0].sections[0].topics;
  assert.deepEqual(
    topics.map((x) => x.number),
    ["1", "2"],
  );
  assert.equal(topics[0].notes, "Includes an example.");
});

test("orphan markers and unclear annotations retain the exact original line", () => {
  const draft = parseSource(
    "  ★\n3.2 Why String objects are immutable\n\n★\n[ ]\n> Unassigned instruction",
  );
  assert.deepEqual(
    draft.lines.filter((l) => l.role === "review").map((l) => l.raw),
    ["  ★", "> Unassigned instruction"],
  );
  const topics = buildTracker(draft, true).phases[0].sections[0].topics;
  assert.equal(topics.length, 1);
  assert.equal(topics[0].starred, true);
  assert.equal(topics[0].done, false);
});

test("topic relocation and heading correction preserve identity and topic numbers", () => {
  const draft = parseSource(example + "\nSection 2 – Indexes\n2.1 B-trees");
  const topic = draft.lines.find((l) => l.number === "1.2")!;
  const [source, dest] = draft.lines.filter((l) => l.role === "section");
  draft.lines = relocateTopic(draft.lines, topic.id, dest.id);
  const sections = buildTracker(draft, true).phases[0].sections;
  assert.deepEqual(
    sections.map((s) => s.topics.length),
    [1, 2],
  );
  assert.equal(sections[1].topics[1].id, topic.id);
  draft.lines = reclassify(draft.lines, source.id, "topic");
  assert.equal(draft.lines.find((l) => l.id === source.id)?.number, "1");
  assert.equal(
    draft.lines.find((l) => l.id === source.id)?.title,
    "SQL Basics",
  );
});

test("empty and heading-only text yield zero topics", () => {
  for (const input of [
    "",
    "# Study tracker\n## Foundations",
    " --- \n===",
    "☐",
  ]) {
    assert.equal(
      parseSource(input).lines.filter((l) => l.role === "topic").length,
      0,
    );
  }
});
