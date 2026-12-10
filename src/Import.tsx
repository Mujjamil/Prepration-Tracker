import { useRef, useState } from "react";
import type { Tracker } from "./model";
import {
  buildTracker,
  parseSource,
  reclassify,
  relocateTopic,
} from "./importer";
import type { ImportDraft, ImportLine, LineRole } from "./importer";
import "./import.css";

export default function Import({
  onCreate,
}: {
  onCreate: (tracker: Tracker) => Promise<void>;
}) {
  const [source, setSource] = useState("");
  const [filename, setFilename] = useState("");
  const [draft, setDraft] = useState<ImportDraft>(() => parseSource(""));
  const [keep, setKeep] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const pending = useRef(false);
  const version = useRef(0);
  const tracker = buildTracker(draft, keep);
  const sections = tracker.phases.flatMap((p) =>
    p.sections.map((s) => ({ ...s, phase: p.title })),
  );
  const topics = sections.flatMap((s) => s.topics);
  const review = draft.lines.filter((line) => line.role === "review");
  const byId = new Map(draft.lines.map((line) => [line.id, line]));
  const hasProgress = draft.lines.some(
    (line) => line.role === "topic" && line.done,
  );
  const valid =
    topics.length > 0 &&
    !review.length &&
    draft.title.trim() &&
    draft.lines.every((line) => line.title.trim());

  function load(value: string, name: string) {
    setSource(value);
    setFilename(name);
    setDraft(parseSource(value, name));
    setKeep(false);
    setTouched(true);
    setError("");
  }
  async function openFile(file?: File) {
    if (!file) return;
    const current = ++version.current;
    const clipping = /\.textclipping$/i.test(file.name);
    try {
      const text = clipping
        ? (await import("./textClipping")).readTextClipping(new Uint8Array(await file.arrayBuffer()))
        : await file.text();
      if (current === version.current) load(text, file.name);
    } catch {
      if (current === version.current)
        setError(
          clipping
            ? "Could not read the text in this clipping. Open it on your Mac, copy the text, and paste it below."
            : "This file could not be read. Try again or paste its text below.",
        );
    }
  }
  function update(id: string, changes: Partial<ImportLine>) {
    setDraft((old) => ({
      ...old,
      lines: old.lines.map((line) =>
        line.id === id ? { ...line, ...changes } : line,
      ),
    }));
  }
  function reorder(id: string, neighborId: string) {
    setDraft((old) => {
      const lines = [...old.lines];
      const a = lines.findIndex((l) => l.id === id);
      const b = lines.findIndex((l) => l.id === neighborId);
      if (a < 0 || b < 0) return old;
      const previous = lines[a];
      lines[a] = lines[b];
      lines[b] = previous;
      return { ...old, lines };
    });
  }
  function kind(line: ImportLine) {
    return (
      <label className="imp-control">
        Line type
        <select
          value={line.role}
          aria-label={`Line type for ${line.title}`}
          onChange={(e) =>
            setDraft((old) => ({
              ...old,
              lines: reclassify(old.lines, line.id, e.target.value as LineRole),
            }))
          }
        >
          {line.role === "review" && (
            <option value="review">Choose a type</option>
          )}
          <option value="phase">Phase</option>
          <option value="section">Section</option>
          <option value="topic">Topic</option>
        </select>
      </label>
    );
  }
  function heading(id: string, type: string) {
    const line = byId.get(id)!;
    return (
      <div className="imp-heading-fields">
        <label className="imp-control">
          {type} name
          <input
            value={line.title}
            aria-label={`${type} name: ${line.title}`}
            onChange={(e) => update(id, { title: e.target.value })}
          />
        </label>
        {kind(line)}
      </div>
    );
  }
  async function create() {
    if (!valid || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await onCreate(tracker);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not save your tracker. Your preview is ready to retry.",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <fieldset
      className="imp-panel"
      disabled={busy}
      aria-label="Import from file"
    >
      <div className="imp-source">
        <div className="imp-source-head">
          <h2>Import from file</h2>
          <label className="imp-file">
            Upload .txt or .textClipping
            <input
              type="file"
              accept=".txt,.textClipping,text/plain"
              aria-label="Upload .txt or .textClipping file"
              onChange={(e) => {
                void openFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        </div>
        <label className="imp-control" htmlFor="import-source">
          Paste your tracker text
        </label>
        <textarea
          id="import-source"
          rows={6}
          placeholder={
            "Phase 1 – Foundations\n1. SQL Basics\n1.1 SELECT and WHERE ★ [ ]"
          }
          value={source}
          onChange={(e) => {
            version.current++;
            load(e.target.value, filename);
          }}
        />
        {filename && <small>{filename}</small>}
      </div>
      {touched && !topics.length && (
        <p className="imp-message" role="status">
          No topics detected. Add a topic name or change a heading into a topic
          below.
        </p>
      )}
      {draft.lines.length > 0 && (
        <div className="imp-preview">
          <h2>Import preview</h2>
          <div className="imp-title">
            <label className="imp-control">
              Tracker title
              <input
                value={draft.title}
                onChange={(e) =>
                  setDraft((old) => ({ ...old, title: e.target.value }))
                }
              />
            </label>
          </div>
          <p className="imp-count" aria-live="polite">
            {tracker.phases.length}{" "}
            {tracker.phases.length === 1 ? "phase" : "phases"} ·{" "}
            {sections.length} {sections.length === 1 ? "section" : "sections"} ·{" "}
            {topics.length} {topics.length === 1 ? "topic" : "topics"}
          </p>
          {!!review.length && (
            <section className="imp-review">
              <h3>Place these lines</h3>
              {review.map((line) => (
                <div className="imp-review-line" key={line.id}>
                  <pre>{line.raw}</pre>
                  <div className="imp-heading-fields">
                    {kind(line)}
                    {!!topics.length && (
                      <label className="imp-control">
                        Attach as a note
                        <select
                          value=""
                          onChange={(e) => {
                            const target = e.target.value;
                            setDraft((old) => ({
                              ...old,
                              lines: old.lines
                                .filter((l) => l.id !== line.id)
                                .map((l) =>
                                  l.id === target
                                    ? {
                                        ...l,
                                        notes: [l.notes, line.raw]
                                          .filter(Boolean)
                                          .join("\n"),
                                      }
                                    : l,
                                ),
                            }));
                          }}
                        >
                          <option value="">Choose topic</option>
                          {sections.map((s) => (
                            <optgroup
                              key={s.id}
                              label={s.phase + " / " + s.title}
                            >
                              {s.topics.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {[t.number, t.title]
                                    .filter(Boolean)
                                    .join(" ")}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      </label>
                    )}
                    <button
                      type="button"
                      className="imp-text-btn"
                      onClick={() =>
                        setDraft((old) => ({
                          ...old,
                          lines: old.lines.filter((l) => l.id !== line.id),
                        }))
                      }
                    >
                      Ignore line
                    </button>
                  </div>
                </div>
              ))}
            </section>
          )}
          <div className="imp-tree">
            {tracker.phases.map((p) => (
              <details className="imp-phase" open key={p.id}>
                <summary>{p.title || "Unnamed phase"}</summary>
                {heading(p.id, "Phase")}
                {p.sections.map((s) => (
                  <details className="imp-section" key={s.id} open>
                    <summary>
                      {s.title || "Unnamed section"}{" "}
                      <small>({s.topics.length})</small>
                    </summary>
                    {heading(s.id, "Section")}
                    {s.topics.map((t, index) => {
                      const line = byId.get(t.id)!;
                      return (
                        <details className="imp-topic" key={t.id}>
                          <summary>
                            {t.number && (
                              <span className="imp-topic-num">{t.number} </span>
                            )}
                            {t.title || "Unnamed topic"}{" "}
                            {t.starred && <span aria-label="Starred">★</span>}{" "}
                            {line.done && (
                              <span aria-label="Checked in file">☑</span>
                            )}
                          </summary>
                          <div className="imp-topic-fields">
                            <label className="imp-control">
                              Topic number
                              <input
                                value={t.number}
                                onChange={(e) =>
                                  update(t.id, { number: e.target.value })
                                }
                              />
                            </label>
                            <label className="imp-control">
                              Topic name
                              <input
                                value={line.title}
                                onChange={(e) =>
                                  update(t.id, { title: e.target.value })
                                }
                              />
                            </label>
                            {kind(line)}
                            <label className="imp-control">
                              Move to section
                              <select
                                value={s.id}
                                onChange={(e) => {
                                  const destination = e.target.value;
                                  setDraft((old) => ({
                                    ...old,
                                    lines: relocateTopic(
                                      old.lines,
                                      t.id,
                                      destination,
                                    ),
                                  }));
                                }}
                              >
                                {sections.map((dest) => (
                                  <option key={dest.id} value={dest.id}>
                                    {dest.phase} / {dest.title}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <div className="imp-reorder imp-wide">
                              <button
                                type="button"
                                disabled={index === 0}
                                aria-label={`Move ${t.title} up`}
                                onClick={() =>
                                  reorder(t.id, s.topics[index - 1].id)
                                }
                              >
                                Move up
                              </button>
                              <button
                                type="button"
                                disabled={index === s.topics.length - 1}
                                aria-label={`Move ${t.title} down`}
                                onClick={() =>
                                  reorder(t.id, s.topics[index + 1].id)
                                }
                              >
                                Move down
                              </button>
                            </div>
                            <label className="imp-control imp-wide">
                              Notes
                              <textarea
                                rows={2}
                                value={line.notes}
                                onChange={(e) =>
                                  update(t.id, { notes: e.target.value })
                                }
                              />
                            </label>
                            <label className="imp-choice">
                              <input
                                type="checkbox"
                                checked={line.starred}
                                onChange={(e) =>
                                  update(t.id, { starred: e.target.checked })
                                }
                              />{" "}
                              Priority star
                            </label>
                          </div>
                        </details>
                      );
                    })}
                  </details>
                ))}
              </details>
            ))}
          </div>
          {hasProgress && (
            <fieldset className="imp-progress">
              <legend>Completion</legend>
              <label className="imp-choice">
                <input
                  type="radio"
                  name="import-progress"
                  checked={!keep}
                  onChange={() => setKeep(false)}
                />
                Start fresh
              </label>
              <label className="imp-choice">
                <input
                  type="radio"
                  name="import-progress"
                  checked={keep}
                  onChange={() => setKeep(true)}
                />
                Keep progress from file
              </label>
            </fieldset>
          )}
          <button
            type="button"
            className="imp-create"
            disabled={!valid || busy}
            onClick={create}
          >
            {busy
              ? "Saving…"
              : error
                ? "Retry create tracker"
                : "Create tracker"}
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="imp-message">
          {error}
        </p>
      )}
    </fieldset>
  );
}
