import { useMemo, useRef, useState } from "react";
import type { TextareaHTMLAttributes } from "react";
import { Pencil } from "lucide-react";
import { parseNote, tableClipboardText } from "./noteTables";
import type { NoteBlock } from "./noteTables";

function cellText(text: string) {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((part, i) => {
    if (i % 2 === 0) return part;
    if (part.startsWith("`")) return <code key={i}>{part.slice(1, -1)}</code>;
    return <strong key={i}>{part.slice(2, -2)}</strong>;
  });
}

function Content({ blocks }: { blocks: NoteBlock[] }) {
  return <div className="note-content">{blocks.map((block, i) => typeof block === "string"
    ? <p key={i}>{block}</p>
    : <div className="note-table-scroll" role="region" aria-label="Answer table" tabIndex={0} key={i}>
        <table>
          <thead><tr>{block.header.map((cell, j) =>
            <th scope="col" key={j} style={{ textAlign: block.alignment[j] }}>{cellText(cell)}</th>)}</tr></thead>
          <tbody>{block.rows.map((row, k) => <tr key={k}>{row.map((cell, j) =>
            <td key={j} style={{ textAlign: block.alignment[j] }}>{cellText(cell)}</td>)}</tr>)}</tbody>
        </table>
      </div>)}</div>;
}

export function ReadAnswer({ text }: { text: string }) {
  return <Content blocks={useMemo(() => parseNote(text), [text])} />;
}

export function AnswerEditor({ text, update, inline, ...props }: {
  text: string;
  update: (text: string) => void;
  inline?: boolean;
} & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const blocks = useMemo(() => parseNote(text), [text]);
  const hasTable = blocks.some(block => typeof block !== "string");
  const [editing, setEditing] = useState(false);
  const previewAfterPaste = useRef(false);
  const showField = !inline || !hasTable || editing;

  return <>
    {inline && hasTable && <button type="button" className="note-edit-toggle"
      onClick={() => setEditing(!editing)}>
      {editing ? "Done editing notes" : <><Pencil size={13} /> Edit notes</>}
    </button>}
    {showField && <textarea {...props} value={text}
      onFocus={() => setEditing(true)}
      onChange={e => {
        update(e.target.value);
        if (previewAfterPaste.current) setEditing(false);
        previewAfterPaste.current = false;
      }}
      onPaste={e => {
        const plain = e.clipboardData.getData("text/plain");
        const pasted = tableClipboardText(e.clipboardData.getData("text/html"), plain);
        const field = e.currentTarget;
        previewAfterPaste.current = Boolean(inline && pasted && field.selectionStart === 0
          && field.selectionEnd === field.value.length && parseNote(pasted).some(block => typeof block !== "string"));
        if (pasted !== plain) {
          e.preventDefault();
          field.setRangeText(pasted, field.selectionStart, field.selectionEnd, "end");
          update(field.value);
          if (previewAfterPaste.current) setEditing(false);
          previewAfterPaste.current = false;
        }
      }} />}
    {hasTable && <Content blocks={blocks} />}
  </>;
}
