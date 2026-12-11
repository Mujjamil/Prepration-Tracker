import { uid } from "./model";
import type { Phase, Section, Topic, Tracker } from "./model";

export type LineRole = "phase" | "section" | "topic" | "review";
export interface ImportLine {
  id: string;
  role: LineRole;
  raw: string;
  title: string;
  number: string;
  done: boolean;
  starred: boolean;
  notes: string;
}
export interface ImportDraft {
  id: string;
  title: string;
  lines: ImportLine[];
}

const phaseHeading = /^(?:phase|part)\s+(?:\d+|[ivxlcdm]+|[a-z])\b/i;
const sectionHeading =
  /^(?:section|chapter|module|unit)\s+(?:\d+|[ivxlcdm]+|[a-z])\b/i;
const checkedMark = /\[\s*[xX✓✔]\s*\]|[☑☒✅]/u;
const boxOrStar = /\[\s*(?:[xX✓✔])?\s*\]|[☐☑☒✅□★⭐]\uFE0F?/gu;
const bullet = /^(?:[-+*•▪◦‣]\s+)/;
const numericPrefix = /^(\d+(?:\.\d+)*)(?:[.)\s:-]+)(.+)$/;

function makeLine(role: LineRole, title: string, raw = title): ImportLine {
  return {
    id: uid(),
    role,
    raw,
    title,
    number: "",
    done: false,
    starred: false,
    notes: "",
  };
}

export function normalizeOutline(lines: ImportLine[]): ImportLine[] {
  const result: ImportLine[] = [];
  let phase = false;
  let section = false;
  for (const line of lines) {
    if (line.role === "phase") {
      phase = true;
      section = false;
    }
    if (line.role === "topic" || line.role === "section") {
      if (!phase) {
        result.push(makeLine("phase", "Study plan"));
        phase = true;
      }
      if (!section && line.role === "topic")
        result.push(makeLine("section", "Topics"));
      section = true;
    }
    result.push(line);
  }
  return result;
}

function readLine(raw: string) {
  const trimmed = raw.trim();
  const markdown = /^(#{1,6})\s+/.exec(trimmed);
  const body = trimmed
    .replace(/^-{3,}$|^_{3,}$|^={3,}$/g, "")
    .replace(/^#{1,6}\s+/, "")
    .replace(/\s+#+$/, "");
  const withoutBullet = body.replace(bullet, "");
  const hasMarker = withoutBullet !== withoutBullet.replace(boxOrStar, "");
  const clean = withoutBullet
    .replace(boxOrStar, "")
    .trim()
    .replace(bullet, "")
    .trim();
  const number = numericPrefix.exec(clean);
  return {
    raw,
    clean,
    indent: raw.length - raw.trimStart().length,
    depth: markdown?.[1].length ?? 0,
    hasMarker,
    listed: bullet.test(body),
    number,
    done: checkedMark.test(body),
    starred: /[★⭐]/u.test(body),
  };
}

export function parseSource(text: string, filename = ""): ImportDraft {
  const rows = text
    .replace(/^\uFEFF/, "")
    .split(/\r\n?|\n/)
    .map(readLine)
    .filter((row) => row.clean || row.hasMarker);
  const draft: ImportDraft = {
    id: uid(),
    title: filename.replace(/\.(?:txt|textclipping)$/i, "").trim() || "Untitled tracker",
    lines: [],
  };
  // Exported trackers include a calculated progress summary below the title.
  if (/^Progress:\s*\d+\s*\/\s*\d+$/i.test(rows[1]?.raw.trim() ?? "")) rows.splice(1, 1);
  const first = rows[0];
  const second = rows[1];
  const nextStartsOutline =
    second &&
    (phaseHeading.test(second.clean) ||
      sectionHeading.test(second.clean) ||
      (second.depth > 0 && first?.depth === 0) ||
      (second.number &&
        rows[2]?.number?.[1].startsWith(second.number[1] + ".")));
  const hasTitle =
    first &&
    !phaseHeading.test(first.clean) &&
    !sectionHeading.test(first.clean) &&
    !first.number &&
    !first.listed &&
    !first.hasMarker &&
    (first.depth === 1 ||
      /\b(?:tracker|study plan|syllabus)\s*$/i.test(first.clean) ||
      (first.depth === 0 && nextStartsOutline));
  if (hasTitle) draft.title = rows.shift()!.clean;
  let prior: ImportLine | undefined;
  let priorIndent = 0;
  for (const [index, row] of rows.entries()) {
    if (!row.clean && row.hasMarker) {
      if (prior) {
        if (checkedMark.test(row.raw) || /\[\s*\]|[☐□]/u.test(row.raw))
          prior.done = row.done;
        prior.starred ||= row.starred;
      } else draft.lines.push(makeLine("review", row.raw, row.raw));
      continue;
    }
    const following = rows[index + 1];
    let role: LineRole = "topic";
    if (phaseHeading.test(row.clean)) role = "phase";
    else if (sectionHeading.test(row.clean)) role = "section";
    else if (row.depth) {
      // A Markdown heading with another heading level beneath it groups sections.
      let hasSubheading = false;
      for (let next = index + 1; next < rows.length; next++) {
        if (rows[next].depth) {
          hasSubheading = rows[next].depth > row.depth;
          break;
        }
        if (phaseHeading.test(rows[next].clean)) break;
      }
      role = hasSubheading || row.depth === 1 ? "phase" : "section";
    } else if (
      row.number &&
      !row.number[1].includes(".") &&
      following &&
      (following.number?.[1].startsWith(row.number[1] + ".") ||
        (following.listed && !row.hasMarker))
    )
      role = "section";
    else if (!row.listed && !row.number && !row.hasMarker) {
      const note = /^(?:note[s]?|explanation|example|tip)\s*:\s*/i.exec(
        row.clean,
      );
      if (prior && (note || row.indent > priorIndent)) {
        const value = note ? row.clean.slice(note[0].length) : row.clean;
        prior.notes = [prior.notes, value].filter(Boolean).join("\n");
        continue;
      }
      // Keep unassigned annotations and prose intact for explicit placement.
      if (
        note ||
        /^\s*(?:[>]|[|]|\/\/)/.test(row.raw) ||
        (prior &&
          /[.!?]$/.test(row.clean) &&
          row.clean.split(/\s+/).length >= 8)
      )
        role = "review";
    }
    const line = makeLine(
      role,
      role === "topic" && row.number ? row.number[2].trim() : row.clean,
      row.raw,
    );
    line.number = role === "topic" ? (row.number?.[1] ?? "") : "";
    line.done = row.done;
    line.starred = row.starred;
    draft.lines.push(line);
    prior = role === "topic" ? line : undefined;
    priorIndent = row.indent;
  }
  draft.lines = normalizeOutline(draft.lines);
  return draft;
}

export function buildTracker(
  draft: ImportDraft,
  keepProgress: boolean,
): Tracker {
  const phases: Phase[] = [];
  let phase: Phase | undefined;
  let section: Section | undefined;
  for (const line of draft.lines) {
    if (line.role === "phase") {
      phase = { id: line.id, title: line.title.trim(), sections: [] };
      phases.push(phase);
      section = undefined;
    } else if (line.role === "section" && phase) {
      section = { id: line.id, title: line.title.trim(), topics: [] };
      phase.sections.push(section);
    } else if (line.role === "topic" && section) {
      const topic: Topic = {
        id: line.id,
        title: line.title.trim(),
        number: line.number.trim(),
        done: keepProgress && line.done,
        starred: line.starred,
        revise: false,
        notes: line.notes,
      };
      section.topics.push(topic);
    }
  }
  return {
    id: draft.id,
    title: draft.title.trim(),
    phases,
    lastSection: phases.flatMap((p) => p.sections)[0]?.id ?? "",
    theme: "paper",
  };
}

export function reclassify(
  lines: ImportLine[],
  id: string,
  role: LineRole,
): ImportLine[] {
  return normalizeOutline(
    lines.map((line) => {
      if (line.id !== id || line.role === role) return line;
      const prefix = numericPrefix.exec(line.title);
      if (role === "topic" && prefix)
        return { ...line, role, title: prefix[2].trim(), number: prefix[1] };
      const title =
        line.role === "topic" && line.number
          ? line.number + " " + line.title
          : line.title;
      return { ...line, role, title, number: "" };
    }),
  );
}

export function relocateTopic(
  lines: ImportLine[],
  id: string,
  sectionId: string,
): ImportLine[] {
  const topic = lines.find((line) => line.id === id && line.role === "topic");
  if (!topic) return lines;
  const result = lines.filter((line) => line.id !== id);
  const sectionIndex = result.findIndex(
    (line) => line.id === sectionId && line.role === "section",
  );
  if (sectionIndex < 0) return lines;
  let end = sectionIndex + 1;
  while (
    end < result.length &&
    result[end].role !== "phase" &&
    result[end].role !== "section"
  )
    end++;
  result.splice(end, 0, topic);
  return result;
}
