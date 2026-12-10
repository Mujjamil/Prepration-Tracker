import assert from "node:assert/strict";
import test from "node:test";
import { build, buildBinary } from "plist";
import { readTextClipping } from "./textClipping";
import { parseSource } from "./importer";

const outline = "Phase 1 – Java\n1. Strings\n1.1 String pool ★ [x]";
const clipping = { "UTI-Data": { "public.utf8-plain-text": new TextEncoder().encode(outline) } };

test("binary and XML clippings produce the same Java outline as pasted text", () => {
  for (const bytes of [buildBinary(clipping), new TextEncoder().encode(build(clipping))]) {
    const text = readTextClipping(bytes);
    assert.equal(text, outline);
    const draft = parseSource(text, "Java Full Stack.textClipping");
    assert.equal(draft.title, "Java Full Stack");
    assert.equal(draft.lines.at(-1)?.done, true);
    assert.equal(draft.lines.at(-1)?.starred, true);
  }
});

test("reads UTF-16 data and rejects clippings without accessible text", () => {
  const bytes = Uint8Array.of(0xfe, 0xff, 0x26, 0x05);
  assert.equal(readTextClipping(buildBinary({ "UTI-Data": { "public.utf16-external-plain-text": bytes } })), "★");
  assert.throws(() => readTextClipping(buildBinary({ "UTI-Data": {} })));
  assert.throws(() => readTextClipping(new Uint8Array()));
});
