import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { BookOpen, ChevronDown, Layers, Maximize2, X } from "lucide-react";
import type { Tracker } from "./model";
import { ReadAnswer } from "./NoteAnswer";
import "./full-review.css";

const Preview = lazy(() =>
  import("./CodeExamples").then((m) => ({ default: m.CodePreview })),
);

export default function FullReview({ tracker }: { tracker: Tracker }) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) {
      dialog.current?.showModal();
      dialog.current
        ?.querySelector<HTMLElement>(".full-scroll")
        ?.focus({ preventScroll: true });
    }
  }, [open]);
  const groups = tracker.phases.flatMap((phase) =>
    phase.sections
      .filter((section) => section.topics.length)
      .map((section) => ({ phase, section })),
  );
  const count = groups.reduce((n, g) => n + g.section.topics.length, 0);
  if (!count) return null;
  return (
    <>
      <button
        className="st-btn full-trigger"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Maximize2 size={15} /> Open fully
      </button>
      {open && (
        <dialog
          className="full-review"
          ref={dialog}
          aria-labelledby="full-title"
          onClose={() => setOpen(false)}
        >
          <header>
            <div className="full-bar">
              <strong>
                <BookOpen size={18} /> Rapid practice
              </strong>
              <div className="full-jump">
                <Layers size={15} /> Modules <ChevronDown size={14} />
                <select
                  aria-label="Jump to module"
                  value=""
                  onChange={(event) => {
                    const target =
                      dialog.current?.querySelectorAll<HTMLElement>(
                        ".full-module",
                      )[Number(event.target.value)];
                    target?.focus({ preventScroll: true });
                    target?.scrollIntoView({ block: "start" });
                  }}
                >
                  <option value="" disabled>
                    Jump to module
                  </option>
                  {groups.map(({ phase, section }, i) => (
                    <option value={i} key={section.id}>
                      {phase.title} / {section.title}
                    </option>
                  ))}
                </select>
              </div>
              <button
                className="full-close"
                aria-label="Close"
                title="Close (Esc)"
                onClick={() => dialog.current?.close()}
              >
                <X size={18} />
              </button>
            </div>
          </header>
          <div className="full-scroll" tabIndex={0}>
            <div className="full-page">
              <div className="full-intro">
                <h1 id="full-title">{tracker.title}</h1>
                <p className="full-meta">
                  {count} {count === 1 ? "question" : "questions"} ·{" "}
                  {groups.length} {groups.length === 1 ? "module" : "modules"}
                </p>
              </div>
              {groups.map(({ phase, section }) => (
                <section key={section.id} className="full-module" tabIndex={-1}>
                  <h2>
                    <span>{phase.title}</span>
                    {section.title}
                    <small>
                      {section.topics.length}{" "}
                      {section.topics.length === 1 ? "question" : "questions"}
                    </small>
                  </h2>
                  {section.topics.map((topic, index) => {
                    const examples =
                      topic.examples?.filter((ex) => ex.code.trim()) ?? [];
                    return (
                      <article key={topic.id}>
                        <h3>
                          <span>{topic.number?.trim() || index + 1}</span>
                          {topic.title}
                        </h3>
                        {topic.notes.trim() && (
                          <ReadAnswer text={topic.notes} />
                        )}
                        {examples.length > 0 && (
                          <Suspense fallback={<small>Loading code…</small>}>
                            {examples.map((example) => (
                              <div className="code-example" key={example.id}>
                                <div className="code-actions">
                                  {example.language}
                                </div>
                                <Preview example={example} />
                              </div>
                            ))}
                          </Suspense>
                        )}
                      </article>
                    );
                  })}
                </section>
              ))}
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
