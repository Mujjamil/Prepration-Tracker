type Alignment = "left" | "center" | "right";
export type NoteBlock = string | {
  header: string[];
  alignment: Alignment[];
  rows: string[][];
};

function pipeCells(line: string) {
  const cells = [""];
  const source = line.trim();
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === "\\" && /[|\\]/.test(source[i + 1] ?? "")) {
      cells[cells.length - 1] += source[++i];
    } else if (char === "|") {
      cells.push("");
    } else {
      cells[cells.length - 1] += char;
    }
  }
  if (cells.length === 1) return [];
  if (cells[0] === "") cells.shift();
  if (cells.at(-1) === "") cells.pop();
  return cells.map(cell => cell.trim());
}

export function parseNote(text: string): NoteBlock[] {
  const lines = text.split(/\r\n?|\n/);
  const blocks: NoteBlock[] = [];
  let prose: string[] = [];
  let fence = "";
  function flush() {
    if (prose.length) blocks.push(prose.join("\n"));
    prose = [];
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence || marker) {
      prose.push(line);
      if (!fence) fence = marker!;
      else if (marker?.startsWith(fence) && line.trim() === marker) fence = "";
      continue;
    }

    const next = lines[i + 1] ?? "";
    if (line.includes("|") && /^\s*[:|\s-]+$/.test(next)) {
      const header = pipeCells(line);
      const rules = pipeCells(next);
      if (header.length && rules.length === header.length && rules.every(r => /^:?-+:?$/.test(r))) {
        const alignment: Alignment[] = rules.map(r =>
          r.endsWith(":") ? (r.startsWith(":") ? "center" : "right") : "left");
        const rows: string[][] = [];
        i++;
        while (i + 1 < lines.length) {
          const row = pipeCells(lines[i + 1]);
          if (!row.length || row.length > header.length) break;
          rows.push(header.map((_, column) => row[column] ?? ""));
          i++;
        }
        flush();
        blocks.push({ header, alignment, rows });
        continue;
      }
    }

    if (line.trimStart() === line && line.includes("\t") && next.includes("\t")) {
      const header = line.split("\t");
      const rows: string[][] = [];
      while (i + 1 < lines.length) {
        const row = lines[i + 1].split("\t");
        if (row.length !== header.length) break;
        rows.push(row);
        i++;
      }
      if (rows.length) {
        flush();
        blocks.push({ header, alignment: [], rows });
        continue;
      }
    }
    prose.push(line);
  }
  flush();
  return blocks;
}

// Some browsers copy a rendered table as HTML with no column separators in plain text.
export function tableClipboardText(html: string, plain: string): string {
  if (!/<table\b/i.test(html) || parseNote(plain).some(block => typeof block !== "string")) return plain;
  const template = document.createElement("template");
  template.innerHTML = html;
  const tables = Array.from(template.content.querySelectorAll("table"));
  if (!tables.length) return plain;

  // Work only on the inert fragment. Only its text is inserted into the note.
  template.content.querySelectorAll("script,style").forEach(node => node.remove());
  template.content.querySelectorAll("br").forEach(node => node.replaceWith("\n"));
  for (const table of tables) {
    const rows = Array.from(table.rows, row => Array.from(row.cells, cell =>
      (cell.textContent ?? "").trim().replace(/\s+/g, " ").replaceAll("\\", "\\\\").replaceAll("|", "\\|")));
    const columns = Math.max(0, ...rows.map(row => row.length));
    if (!columns) continue;
    rows.splice(1, 0, Array(columns).fill("---"));
    const markdown = rows.map(row => "| " + Array.from({ length: columns }, (_, i) => row[i] ?? "").join(" | ") + " |");
    table.replaceWith("\n\n" + markdown.join("\n") + "\n\n");
  }
  template.content.querySelectorAll("p,div,li,h1,h2,h3,h4,h5,h6").forEach(node => node.append("\n"));
  return template.content.textContent?.trim() || plain;
}
