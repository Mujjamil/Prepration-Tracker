import { parse } from "plist";

const formats = [
  ["public.utf8-plain-text", "utf-8"],
  ["public.utf16-external-plain-text", "utf-16le"],
  ["public.utf16-plain-text", "utf-16le"],
  ["com.apple.traditional-mac-plain-text", "macintosh"],
] as const;

export function readTextClipping(bytes: Uint8Array): string {
  if (!bytes.length) throw new Error("Empty clipping.");
  const utf8 = new TextDecoder();
  const binary = utf8.decode(bytes.subarray(0, 8)) === "bplist00";
  const plist = parse(binary ? bytes : utf8.decode(bytes).trimStart());
  if (plist && typeof plist === "object" && "UTI-Data" in plist) {
    const contents = plist["UTI-Data"];
    if (contents && typeof contents === "object" && !Array.isArray(contents) && !(contents instanceof Date) && !(contents instanceof Uint8Array)) {
      for (const [key, encoding] of formats) {
        const value = contents[key];
        if (typeof value === "string" && value.trim()) return value;
        if (value instanceof Uint8Array && value.length) {
          const bigEndian = encoding === "utf-16le" && value[0] === 0xfe && value[1] === 0xff;
          const text = new TextDecoder(bigEndian ? "utf-16be" : encoding).decode(value);
          if (text.trim()) return text;
        }
      }
    }
  }
  throw new Error("No plain text in this clipping.");
}
