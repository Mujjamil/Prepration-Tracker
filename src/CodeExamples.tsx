import { useMemo, useState } from "react";
import { Code2, Plus, Terminal } from "lucide-react";
import hljs from "highlight.js/lib/core";
import java from "highlight.js/lib/languages/java";
import sql from "highlight.js/lib/languages/sql";
import python from "highlight.js/lib/languages/python";
import javascript from "highlight.js/lib/languages/javascript";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import css from "highlight.js/lib/languages/css";
import json from "highlight.js/lib/languages/json";
import { uid, type CodeExample } from "./model";
import "./code-examples.css";

const grammars = {
  Java: java,
  SQL: sql,
  Python: python,
  JavaScript: javascript,
  TypeScript: typescript,
  HTML: xml,
  CSS: css,
  JSON: json,
};
for (const [name, grammar] of Object.entries(grammars))
  hljs.registerLanguage(name.toLowerCase(), grammar);

export function CodePreview({ example }: { example: CodeExample }) {
  // Highlight.js escapes the source before adding its own token spans.
  const markup = useMemo(
    () =>
      Object.hasOwn(grammars, example.language)
        ? hljs.highlight(example.code, {
            language: example.language,
            ignoreIllegals: true,
          }).value
        : null,
    [example.code, example.language],
  );
  return (
    <pre
      tabIndex={0}
      aria-label={example.language === "Output"
        ? "Code output"
        : example.language + " code example"}
    >
      {markup === null ? (
        <code>{example.code}</code>
      ) : (
        <code dangerouslySetInnerHTML={{ __html: markup }} />
      )}
    </pre>
  );
}
export default function CodeExamples({
  examples,
  onChange,
}: {
  examples: CodeExample[];
  onChange: (examples: CodeExample[]) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  function update(id: string, patch: Partial<CodeExample>) {
    onChange(examples.map((ex) => (ex.id === id ? { ...ex, ...patch } : ex)));
  }
  return (
    <div className="code-examples">
      {examples.map((ex) => (
        <div className="code-example" key={ex.id}>
          <div className="code-actions">
            {ex.language === "Output" ? (
              <Terminal size={15} aria-hidden="true" />
            ) : (
              <Code2 size={15} aria-hidden="true" />
            )}
            {editing === ex.id ? (
              <select
                aria-label="Code language"
                value={ex.language}
                onChange={(e) => update(ex.id, { language: e.target.value })}
              >
                {["Plain text", "Output", ...Object.keys(grammars)].map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            ) : (
              <span>{ex.language}</span>
            )}
            <button
              type="button"
              className="code-edit"
              onClick={() => {
                setEditing(editing === ex.id ? null : ex.id);
                setRemoving(null);
              }}
            >
              {editing === ex.id ? "Done" : ex.language === "Output" ? "Edit output" : "Edit code"}
            </button>
            <button
              type="button"
              aria-label="Remove code example"
              onClick={() => setRemoving(ex.id)}
            >
              Remove
            </button>
          </div>
          {removing === ex.id && (
            <div className="code-confirm">
              Delete this code example?{" "}
              <button onClick={() => setRemoving(null)}>Cancel</button>
              <button
                onClick={() => {
                  onChange(examples.filter((item) => item.id !== ex.id));
                  setRemoving(null);
                }}
              >
                Delete example
              </button>
            </div>
          )}
          {editing === ex.id ? (
            <textarea
              className="code-input"
              autoFocus
              aria-label={ex.language === "Output" ? "Code output" : "Code example"}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              wrap="off"
              rows={5}
              placeholder={ex.language === "Output"
                ? "Paste or type the output…"
                : "Paste or type your code…"}
              value={ex.code}
              onChange={(e) => update(ex.id, { code: e.target.value })}
            />
          ) : ex.code ? (
            <CodePreview example={ex} />
          ) : (
            <p className="code-empty">
              {ex.language === "Output" ? "No output added yet." : "No code added yet."}
            </p>
          )}
        </div>
      ))}
      <button
        className="code-add"
        onClick={() => {
          const id = uid();
          setEditing(id);
          setRemoving(null);
          onChange([
            ...examples,
            {
              id,
              language: examples
                .filter((ex) => ex.language !== "Output")
                .at(-1)?.language ?? "Plain text",
              code: "",
            },
          ]);
        }}
      >
        <Plus size={14} /> Add code
      </button>
    </div>
  );
}
