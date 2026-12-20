import FullReview from "./FullReview";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  FileText,
  FolderOpen,
  Layers,
  List,
  ListFilter,
  NotebookPen,
  Maximize2,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  RotateCw,
  Search,
  Share2,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { progress, uid } from "./model";
import type { Phase, Section, Topic, Tracker } from "./model";
import { AnswerEditor, ReadAnswer } from "./NoteAnswer";
import { entrance } from "./entrance";
import "./study.css";

const animateSummary = entrance("dl > div");

function Metric({ label, icon, value, total }: {
  label: string;
  icon: ReactNode;
  value: number;
  total?: number;
}) {
  const fraction = total === undefined ? value / 100 : total ? value / total : 0;
  return (
    <div>
      <dt>
        <span className="st-gauge" aria-hidden="true">
          <svg viewBox="0 0 40 40" fill="none" strokeWidth="2.5">
            <circle cx="20" cy="20" r="18" stroke="var(--line)" />
            <circle cx="20" cy="20" r="18" stroke="currentColor" pathLength="1"
              strokeDasharray="1" strokeDashoffset={1 - fraction} transform="rotate(-90 20 20)" />
          </svg>
          {icon}
        </span>
        {label}
      </dt>
      <dd>{value}{total === undefined ? "%" : <span>/{total}</span>}</dd>
    </div>
  );
}

const CodeExamples = lazy(() => import("./CodeExamples"));

const ReviewCode = lazy(() => import("./CodeExamples").then(module => ({ default: module.CodePreview })));

function QuestionReview({ topic, update, close }: {
  topic: Topic;
  update: (patch: Partial<Pick<Topic, "notes" | "examples">>) => void;
  close: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  const examples = topic.examples?.filter(example => example.code.trim()) ?? [];
  return (
    <dialog className="question-review" ref={dialog} onClose={close} aria-labelledby="review-question">
      <header>
        <span>Question review</span>
        <div className="review-actions">
          <button className="st-review-trigger" onClick={() => setEditing(!editing)}>
            {editing ? <Check size={15} /> : <Pencil size={15} />}
            {editing ? "Done editing" : "Edit"}
          </button>
          <button className="st-btn" onClick={() => dialog.current?.close()}><X size={16} /> Close</button>
        </div>
      </header>
      <article>
        <h1 id="review-question">{topic.number} {topic.title}</h1>
        {(editing || topic.notes.trim()) && <section>
          <h2 id="review-answer">Answer</h2>
          {editing ? (
            <AnswerEditor className="review-answer-input" aria-labelledby="review-answer"
              rows={8} text={topic.notes} update={notes => update({ notes })} />
          ) : <ReadAnswer text={topic.notes} />}
        </section>}
        {(editing || examples.length > 0) && <section>
          <h2>Code</h2>
          <Suspense fallback={<small>Loading code…</small>}>
            {editing ? (
              <CodeExamples examples={topic.examples ?? []} onChange={examples => update({ examples })} />
            ) : examples.map(example => <div className="code-example" key={example.id}>
              <div className="code-actions">{example.language}</div>
              <ReviewCode example={example} />
            </div>)}
          </Suspense>
        </section>}
        {!editing && !topic.notes.trim() && !examples.length && <p>Select Edit to add an answer or code example.</p>}
      </article>
    </dialog>
  );
}

type Props = {
  tracker: Tracker;
  change: (tracker: Tracker) => void;
  onBack: () => void;
  onShare: () => void;
  initialRevision?: boolean;
};
type Filter = "all" | "incomplete" | "starred" | "revise";
type Write = (edit: (draft: Tracker) => void) => void;
type TopicRow = { topic: Topic; phase: Phase; section: Section };
type Removal = {
  kind: "phase" | "section" | "topic";
  id: string;
  title: string;
  topics: Topic[];
  sections?: number;
};

function sectionRows(tracker: Tracker) {
  return tracker.phases.flatMap((phase) =>
    phase.sections.map((section) => ({ phase, section })),
  );
}
function topicRows(tracker: Tracker): TopicRow[] {
  return sectionRows(tracker).flatMap(({ phase, section }) =>
    section.topics.map((topic) => ({ phase, section, topic })),
  );
}
function getSection(draft: Tracker, id: string) {
  return sectionRows(draft).find((row) => row.section.id === id)?.section;
}
function move<T>(items: T[], index: number, offset: number) {
  const target = index + offset;
  if (target < 0 || target >= items.length) return;
  const [item] = items.splice(index, 1);
  items.splice(target, 0, item);
}
function ToolButton({
  label,
  children,
  onClick,
  disabled,
  pressed,
  className = "",
}: {
  label: string;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={"st-icon " + className}
      disabled={disabled}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
function Order({
  title,
  index,
  length,
  reorder,
}: {
  title: string;
  index: number;
  length: number;
  reorder: (offset: number) => void;
}) {
  return (
    <>
      <ToolButton
        label={"Move " + title + " up"}
        disabled={index === 0}
        onClick={() => reorder(-1)}
      >
        <ArrowUp size={15} />
      </ToolButton>
      <ToolButton
        label={"Move " + title + " down"}
        disabled={index >= length - 1}
        onClick={() => reorder(1)}
      >
        <ArrowDown size={15} />
      </ToolButton>
    </>
  );
}
function Empty({
  icon,
  title,
  children,
  action,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="st-empty">
      <span className="st-empty-icon">{icon}</span>
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  );
}
function RemovalDialog({
  item,
  onClose,
  onRemove,
}: {
  item: Removal;
  onClose: () => void;
  onRemove: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const exampleCount = item.topics.reduce(
    (sum, t) => sum + (t.examples?.length ?? 0),
    0,
  );
  const notes = item.topics.filter((topic) => topic.notes.trim()).length;
  return (
    <dialog
      className="st-dialog"
      ref={dialog}
      onCancel={onClose}
      aria-labelledby="remove-title"
    >
      <h2 id="remove-title">Delete {item.kind}?</h2>
      <p>“{item.title || "Untitled"}” will be permanently deleted.</p>
      <p>
        This removes{" "}
        {item.sections !== undefined && (
          <>
            {item.sections} {item.sections === 1 ? "section" : "sections"},{" "}
          </>
        )}
        {item.topics.length} {item.topics.length === 1 ? "topic" : "topics"} and{" "}
        {notes} {notes === 1 ? "saved note" : "saved notes"}
        {exampleCount > 0 &&
          ` plus ${exampleCount} code example${exampleCount === 1 ? "" : "s"}`}
        .
      </p>
      <div className="st-dialog-actions">
        <button className="st-btn" autoFocus onClick={onClose}>
          Cancel
        </button>
        <button className="st-btn st-danger" onClick={onRemove}>
          Delete {item.kind}
        </button>
      </div>
    </dialog>
  );
}

export default function Study({
  tracker,
  change,
  onBack,
  onShare,
  initialRevision = false,
}: Props) {
  const [edit, setEdit] = useState(false);
  const [mobileOutline, setMobileOutline] = useState(false);
  const [hideOutline, setHideOutline] = useState(false);
  const [modules, setModules] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [revision, setRevision] = useState(initialRevision);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [closedPhases, setClosedPhases] = useState<Set<string>>(new Set());
  const [openNotes, setOpenNotes] = useState<Set<string>>(new Set());
  const [reviewId, setReviewId] = useState("");
  const [removal, setRemoval] = useState<Removal | null>(null);
  const [focusId, setFocusId] = useState("");
  const contentRef = useRef<HTMLDivElement>(null);
  const sections = sectionRows(tracker);
  const selected =
    sections.find((item) => item.section.id === tracker.lastSection) ??
    sections[0];
  const section = selected?.section;
  const rows = topicRows(tracker);
  const reviewRow = reviewId ? rows.find(row => row.topic.id === reviewId) : undefined;
  const flagged = rows.filter(({ topic }) => topic.revise);
  const { done, total, percent } = progress(tracker);
  const completedModules = sections.filter(
    ({ section }) =>
      section.topics.length > 0 && section.topics.every((topic) => topic.done),
  ).length;
  const priority = rows.filter(({ topic }) => topic.starred);
  const needle = query.trim().toLocaleLowerCase();
  const crossSection = modules || revision || !!needle || filter !== "all";
  const displayed = rows.filter(({ topic, section: owner, phase }) => {
    if (revision && !topic.revise) return false;
    if (!crossSection && owner.id !== section?.id) return false;
    if (
      (filter === "incomplete" && topic.done) ||
      (filter === "starred" && !topic.starred) ||
      (filter === "revise" && !topic.revise)
    )
      return false;
    return (
      !needle ||
      [
        topic.number,
        topic.title,
        topic.notes,
        ...(topic.examples ?? []).map((example) => example.code),
        phase.title,
        owner.title,
      ]
        .join(" ")
        .toLocaleLowerCase()
        .includes(needle)
    );
  });

  const write: Write = (operation) => {
    const draft = structuredClone(tracker);
    operation(draft);
    change(draft);
  };
  useEffect(() => {
    if (!focusId) return;
    const input = Array.from(
      contentRef.current?.querySelectorAll<HTMLInputElement>(
        "input[data-edit-id]",
      ) ?? [],
    ).find((element) => element.dataset.editId === focusId);
    if (input) {
      input.focus();
      input.select();
      setFocusId("");
    }
  }, [focusId, tracker]);
  function resetFilters() {
    setFilter("all");
    setQuery("");
  }
  function selectSection(id: string) {
    setModules(false);
    setRevision(false);
    resetFilters();
    write((draft) => {
      draft.lastSection = id;
    });
  }
  function toggleSet(set: Set<string>, id: string) {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  }
  function setTopic(id: string, owner: string, patch: Partial<Topic>) {
    write((draft) => {
      const topic = getSection(draft, owner)?.topics.find(
        (item) => item.id === id,
      );
      if (topic) Object.assign(topic, patch);
    });
  }
  function addSection(phase: Phase) {
    const item: Section = { id: uid(), title: "New section", topics: [] };
    setFocusId(item.id);
    setClosedPhases((existing) => {
      const next = new Set(existing);
      next.delete(phase.id);
      return next;
    });
    write((draft) => {
      draft.phases.find((p) => p.id === phase.id)!.sections.push(item);
      draft.lastSection = item.id;
    });
  }
  function addPhase() {
    const phase: Phase = { id: uid(), title: "New phase", sections: [] };
    setFocusId(phase.id);
    write((draft) => {
      draft.phases.push(phase);
    });
  }
  function addTopic() {
    const topic: Topic = {
      id: uid(),
      number: "",
      title: "New topic",
      starred: false,
      done: false,
      revise: false,
      notes: "",
    };
    setFocusId(topic.id);
    setEdit(true);
    setRevision(false);
    resetFilters();
    write((draft) => {
      let owner = section && getSection(draft, section.id);
      if (!owner) {
        const phase = draft.phases[0] ?? {
          id: uid(),
          title: "Phase 1",
          sections: [],
        };
        if (!draft.phases.length) draft.phases.push(phase);
        owner = { id: uid(), title: "Topics", topics: [] };
        phase.sections.push(owner);
      }
      owner.topics.push(topic);
      draft.lastSection = owner.id;
    });
  }
  function remove() {
    if (!removal) return;
    const { kind, id } = removal;
    write((draft) => {
      if (kind === "phase")
        draft.phases = draft.phases.filter((phase) => phase.id !== id);
      if (kind === "section")
        draft.phases.forEach((phase) => {
          phase.sections = phase.sections.filter((s) => s.id !== id);
        });
      if (kind === "topic")
        sectionRows(draft).forEach(({ section: s }) => {
          s.topics = s.topics.filter((t) => t.id !== id);
        });
      if (!getSection(draft, draft.lastSection))
        draft.lastSection = sectionRows(draft)[0]?.section.id ?? "";
    });
    setRemoval(null);
  }
  function moveTo(topic: Topic, from: Section, dest: string) {
    if (dest === from.id) return;
    write((draft) => {
      const source = getSection(draft, from.id);
      const target = getSection(draft, dest);
      if (!source || !target) return;
      const index = source.topics.findIndex((item) => item.id === topic.id);
      if (index >= 0) target.topics.push(source.topics.splice(index, 1)[0]);
    });
  }
  const renderTopic = ({ topic, section: owner, phase }: TopicRow) => (
    <article
      className={"st-topic " + (topic.done ? "st-complete" : "")}
      key={topic.id}
    >
      <div className="st-topic-line">
        <label className="st-check">
          <input
            type="checkbox"
            checked={topic.done}
            aria-label={"Complete " + topic.title}
            onChange={(e) =>
              setTopic(topic.id, owner.id, {
                done: e.target.checked,
              })
            }
          />
          <span>
            <Check size={15} />
          </span>
        </label>
        <div className="st-topic-name">
          {crossSection && !modules && (
            <small>
              {phase.title} / {owner.title}
            </small>
          )}
          <span>
            {topic.number && <b>{topic.number} </b>}
            {topic.title}
          </span>
        </div>
        <div className="st-topic-tools">
          <ToolButton
            label={"Priority star for " + topic.title}
            pressed={topic.starred}
            className={topic.starred ? "st-starred" : ""}
            onClick={() =>
              setTopic(topic.id, owner.id, {
                starred: !topic.starred,
              })
            }
          >
            <Star size={17} fill={topic.starred ? "currentColor" : "none"} />
          </ToolButton>
          <ToolButton
            label={"Revise again: " + topic.title}
            pressed={topic.revise}
            className={topic.revise ? "st-flagged" : ""}
            onClick={() =>
              setTopic(topic.id, owner.id, {
                revise: !topic.revise,
              })
            }
          >
            <RotateCw size={17} />
          </ToolButton>
          <button
            className={
              "st-icon " +
              (topic.notes || topic.examples?.length || openNotes.has(topic.id)
                ? "st-has-note"
                : "")
            }
            aria-label={"Notes for " + topic.title}
            aria-expanded={openNotes.has(topic.id)}
            title={"Notes for " + topic.title}
            onClick={() => setOpenNotes((old) => toggleSet(old, topic.id))}
          >
            <NotebookPen size={17} />
          </button>
        </div>
      </div>
      {openNotes.has(topic.id) && (
        <div className="st-note">
          <div className="st-note-heading">
            <label htmlFor={"note-" + topic.id}>Personal notes</label>
            <button
              type="button"
              className="st-review-trigger"
              aria-haspopup="dialog"
              onClick={() => setReviewId(topic.id)}
            >
              <Maximize2 size={14} aria-hidden="true" />
              Full-screen review
            </button>
          </div>
          <AnswerEditor inline
            id={"note-" + topic.id}
            aria-label={"Personal notes for " + topic.title}
            rows={3}
            placeholder="Write a reminder, example, or question…"
            text={topic.notes}
            update={notes => setTopic(topic.id, owner.id, { notes })}
          />
          <Suspense fallback={<small>Loading code editor…</small>}>
            <CodeExamples
              examples={topic.examples ?? []}
              onChange={(examples) =>
                setTopic(topic.id, owner.id, { examples })
              }
            />
          </Suspense>
        </div>
      )}
    </article>
  );
  const grouped = new Map<string, TopicRow[]>();
  if (modules)
    for (const row of displayed) {
      const group = grouped.get(row.section.id);
      if (group) group.push(row);
      else grouped.set(row.section.id, [row]);
    }
  const visibleModules = modules
    ? sections.filter(
        ({ section }) =>
          grouped.has(section.id) ||
          (!needle && filter === "all" && !section.topics.length),
      )
    : [];
  const addButton = (
    <button className="st-btn st-primary" onClick={addTopic}>
      <Plus size={16} /> Add topic
    </button>
  );

  const title = tracker.title.trim();
  const titleClass = title.toLowerCase() === "java full stack"
    ? "st-java-heading"
    : title.length > 42 ? "st-long-heading" : undefined;

  return (
    <div className="study-page" ref={contentRef}>
      <button className="st-back" onClick={onBack}>
        <ArrowLeft size={15} /> My Trackers
      </button>
      <header className="st-titlebar">
        <div className="st-title-wrap">
          {edit ? (
            <label className="st-title-label">
              Tracker title
              <input
                aria-label="Tracker title"
                value={tracker.title}
                onChange={(event) =>
                  write((draft) => {
                    draft.title = event.target.value;
                  })
                }
              />
            </label>
          ) : (
            <h1 className={titleClass}>
              {tracker.title}
            </h1>
          )}
        </div>
        <div className="st-actions">
          <button className="st-btn" onClick={onShare}>
            <Share2 size={16} /> Share
          </button>
          <button
            className={"st-btn " + (edit ? "st-primary" : "")}
            onClick={() => {
              setEdit(!edit);
              setModules(false);
              setHideOutline(false);
              setMobileOutline(false);
              resetFilters();
              setRevision(false);
            }}
          >
            {edit ? <Check size={16} /> : <Pencil size={16} />}{" "}
            {edit ? "Done editing" : "Edit tracker"}
          </button>
        </div>
      </header>
      <section ref={animateSummary} className="st-summary" aria-label="Tracker progress">
        <dl>
          <Metric label="Overall progress" icon={<CircleCheck size={17} />} value={percent} />
          <Metric label="Topics completed" icon={<CheckCheck size={17} />} value={done} total={total} />
          <Metric label="Modules completed" icon={<Layers size={17} />} value={completedModules} total={sections.length} />
          <Metric label="Priority topics" icon={<Star size={17} />}
            value={priority.filter(({ topic }) => topic.done).length} total={priority.length} />
        </dl>
        <div
          className="st-track"
          role="progressbar"
          aria-label="Overall tracker progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <i style={{ transform: `scaleX(${percent / 100})` }} />
        </div>
      </section>
      <div
        className={
          "st-layout " + (hideOutline && !edit ? "st-outline-hidden" : "")
        }
      >
        {hideOutline && !edit && (
          <button
            className="st-restore"
            title="Show outline"
            aria-label="Show outline"
            onClick={() => setHideOutline(false)}
          >
            <PanelLeftOpen size={18} />
          </button>
        )}
        {edit && (
          <button
            className="st-btn st-outline-toggle"
            aria-expanded={mobileOutline}
            aria-controls="study-outline"
            onClick={() => setMobileOutline(!mobileOutline)}
          >
            <Layers size={16} /> Edit phases and sections{" "}
            <ChevronDown size={15} />
          </button>
        )}
        <aside
          id="study-outline"
          className={"st-rail " + (edit && mobileOutline ? "st-rail-edit" : "")}
          aria-label="Tracker outline"
        >
          <div className="st-rail-head">
            <Layers size={16} />
            <h2>Outline</h2>
            {!edit && (
              <ToolButton
                label="Hide outline"
                onClick={() => setHideOutline(true)}
              >
                <PanelLeftClose size={16} />
              </ToolButton>
            )}
          </div>
          {!tracker.phases.length && (
            <p className="st-rail-empty">No phases yet.</p>
          )}
          {tracker.phases.map((phase, pi) => (
            <div className="st-phase" key={phase.id}>
              {edit ? (
                <div className="st-edit-group">
                  <label>
                    Phase{" "}
                    <input
                      aria-label={"Phase " + (pi + 1) + " name"}
                      data-edit-id={phase.id}
                      value={phase.title}
                      onChange={(e) =>
                        write((d) => {
                          d.phases[pi].title = e.target.value;
                        })
                      }
                    />
                  </label>
                  <div className="st-edit-actions">
                    <Order
                      title={phase.title}
                      index={pi}
                      length={tracker.phases.length}
                      reorder={(n) => write((d) => move(d.phases, pi, n))}
                    />
                    <ToolButton
                      label={"Delete phase " + phase.title}
                      onClick={() =>
                        setRemoval({
                          kind: "phase",
                          id: phase.id,
                          title: phase.title,
                          topics: phase.sections.flatMap((s) => s.topics),
                          sections: phase.sections.length,
                        })
                      }
                    >
                      <Trash2 size={15} />
                    </ToolButton>
                  </div>
                </div>
              ) : (
                <button
                  className="st-phase-name"
                  aria-expanded={!closedPhases.has(phase.id)}
                  onClick={() =>
                    setClosedPhases((old) => toggleSet(old, phase.id))
                  }
                >
                  {closedPhases.has(phase.id) ? (
                    <ChevronRight size={15} />
                  ) : (
                    <ChevronDown size={15} />
                  )}
                  <span>{phase.title}</span>
                </button>
              )}
              {(edit || !closedPhases.has(phase.id)) &&
                phase.sections.map((s, si) =>
                  edit ? (
                    <div
                      className={
                        "st-sect-edit " +
                        (section?.id === s.id ? "st-active-edit" : "")
                      }
                      key={s.id}
                    >
                      <label>
                        Section{" "}
                        <input
                          aria-label={
                            "Section " + (si + 1) + " name in " + phase.title
                          }
                          data-edit-id={s.id}
                          value={s.title}
                          onChange={(e) =>
                            write((d) => {
                              d.phases[pi].sections[si].title = e.target.value;
                            })
                          }
                        />
                      </label>
                      <div className="st-edit-actions">
                        <button
                          className="st-text-btn"
                          onClick={() => selectSection(s.id)}
                        >
                          {section?.id === s.id ? "Selected" : "Edit topics"}
                        </button>
                        <Order
                          title={s.title}
                          index={si}
                          length={phase.sections.length}
                          reorder={(n) =>
                            write((d) => move(d.phases[pi].sections, si, n))
                          }
                        />
                        <ToolButton
                          label={"Delete section " + s.title}
                          onClick={() =>
                            setRemoval({
                              kind: "section",
                              id: s.id,
                              title: s.title,
                              topics: s.topics,
                            })
                          }
                        >
                          <Trash2 size={15} />
                        </ToolButton>
                      </div>
                    </div>
                  ) : (
                    <button
                      className={
                        "st-section-link " +
                        (section?.id === s.id && !crossSection
                          ? "is-chosen"
                          : "")
                      }
                      key={s.id}
                      aria-current={section?.id === s.id && !crossSection ? "true" : undefined}
                      onClick={() => selectSection(s.id)}
                    >
                      <FileText size={15} />
                      <span>{s.title}</span>
                      <small>{s.topics.length}</small>
                    </button>
                  ),
                )}
              {edit && (
                <button
                  className="st-text-btn st-add-section"
                  onClick={() => addSection(phase)}
                >
                  <Plus size={14} /> Add section
                </button>
              )}
            </div>
          ))}
          {edit && (
            <button className="st-btn st-add-phase" onClick={addPhase}>
              <Plus size={15} /> Add phase
            </button>
          )}
        </aside>
        <div className="st-main-panel">
          <label className="st-mobile-picker">
            Study section
            <select
              aria-label="Study section"
              value={section?.id ?? ""}
              onChange={(e) => selectSection(e.target.value)}
            >
              {!sections.length && <option value="">No sections yet</option>}
              {tracker.phases.map((p) => (
                <optgroup key={p.id} label={p.title}>
                  {p.sections.map((s) => (
                    <option value={s.id} key={s.id}>
                      {s.title}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          {!edit && (
            <>
              <div className="study-views-row">
                <div className="st-view-tabs" aria-label="Study views">
                  <button
                    className={!revision && !modules ? "is-current" : ""}
                    onClick={() => {
                      setModules(false);
                      setRevision(false);
                      resetFilters();
                    }}
                    aria-pressed={!revision && !modules}
                  >
                    <BookOpen size={16} /> Study
                  </button>
                  <button
                    className={modules ? "is-current" : ""}
                    aria-pressed={modules}
                    onClick={() => {
                      setModules(true);
                      setRevision(false);
                      resetFilters();
                    }}
                  >
                    <Layers size={15} /> Modules
                  </button>
                  <button
                    className={revision ? "is-current" : ""}
                    onClick={() => {
                      setModules(false);
                      setRevision(true);
                      resetFilters();
                    }}
                    aria-pressed={revision}
                  >
                    <RotateCw size={15} /> Revision <span>{flagged.length}</span>
                  </button>
                </div>
                <FullReview tracker={tracker} />
              </div>
              <div className="st-find-row">
                <div className="st-search">
                  <Search size={17} />
                  <input
                    type="search"
                    aria-label="Search topics"
                    placeholder="Search topics…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                {!modules && (
                  <label className="st-filter">
                    <ListFilter size={16} />
                    <select
                      aria-label="Filter topics"
                      value={filter}
                      onChange={(e) => setFilter(e.target.value as Filter)}
                    >
                      <option value="all">All topics</option>
                      <option value="incomplete">Incomplete</option>
                      <option value="starred">Starred</option>
                      <option value="revise">Revise again</option>
                    </select>
                  </label>
                )}
              </div>
            </>
          )}
          {modules && (
            <section
              className="st-modules st-sheet"
              aria-label="Module browser"
            >
              <div className="st-module-tools">
                <div className="st-module-filters" aria-label="Module filters">
                  {(
                    [
                      ["all", "All topics"],
                      ["starred", "Priority"],
                      ["incomplete", "Pending"],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      aria-pressed={filter === value}
                      onClick={() => setFilter(value)}
                    >
                      {label}
                      {value === "starred" && <Star size={13} />}
                    </button>
                  ))}
                </div>
                <div className="st-module-toggle">
                  <button
                    onClick={() =>
                      setExpanded(
                        new Set(
                          visibleModules.map(({ section }) => section.id),
                        ),
                      )
                    }
                  >
                    Expand all
                  </button>
                  <button onClick={() => setExpanded(new Set())}>
                    Collapse all
                  </button>
                </div>
              </div>
              {visibleModules.map(({ section, phase }) => (
                <div className="st-module" key={section.id}>
                  <button
                    className="st-module-heading"
                    aria-expanded={expanded.has(section.id)}
                    onClick={() =>
                      setExpanded((old) => toggleSet(old, section.id))
                    }
                  >
                    {expanded.has(section.id) ? (
                      <ChevronDown size={17} />
                    ) : (
                      <ChevronRight size={17} />
                    )}
                    <span>
                      <small>{phase.title}</small>
                      <strong>{section.title}</strong>
                    </span>
                    <span className="st-count">
                      {section.topics.filter((t) => t.done).length}/
                      {section.topics.length} complete
                    </span>
                  </button>
                  {expanded.has(section.id) &&
                    (grouped.get(section.id)?.map(renderTopic) ?? (
                      <p className="st-module-empty">
                        No topics in this module yet.
                      </p>
                    ))}
                </div>
              ))}
              {!visibleModules.length && (
                <p className="st-module-empty">
                  {sections.length
                    ? "No modules match this filter or search."
                    : "Add a section in Edit tracker to create your first module."}
                </p>
              )}
            </section>
          )}
          {!modules && (
            <section
              className="st-sheet"
              aria-label={edit ? "Edit section topics" : "Topic list"}
            >
              <header className="st-sheet-head">
                <div>
                  {(!crossSection || edit) && selected && (
                    <div className="st-phase-context">
                      <FolderOpen size={14} /> {selected.phase.title}
                    </div>
                  )}
                  <h2>
                    {edit
                      ? (section?.title ?? "Topics")
                      : revision
                        ? "Revision list"
                        : crossSection
                          ? "Matching topics"
                          : (section?.title ?? "Topics")}
                  </h2>
                </div>
                {edit ? (
                  addButton
                ) : (
                  <span className="st-count">
                    {displayed.length}{" "}
                    {displayed.length === 1 ? "topic" : "topics"}
                  </span>
                )}
              </header>
              {edit ? (
                section?.topics.length ? (
                  section.topics.map((topic, ti) => (
                    <div className="st-topic-edit" key={topic.id}>
                      <div className="st-name-fields">
                        <label>
                          Number
                          <input
                            aria-label={"Topic number for " + topic.title}
                            value={topic.number}
                            onChange={(e) =>
                              setTopic(topic.id, section.id, {
                                number: e.target.value,
                              })
                            }
                          />
                        </label>
                        <label>
                          Topic name
                          <input
                            aria-label={"Topic " + (ti + 1) + " name"}
                            data-edit-id={topic.id}
                            value={topic.title}
                            onChange={(e) =>
                              setTopic(topic.id, section.id, {
                                title: e.target.value,
                              })
                            }
                          />
                        </label>
                      </div>
                      <div className="st-topic-edit-tools">
                        <label>
                          Move to{" "}
                          <select
                            aria-label={"Move " + topic.title + " to section"}
                            value={section.id}
                            onChange={(e) =>
                              moveTo(topic, section, e.target.value)
                            }
                          >
                            {sections.map((item) => (
                              <option
                                value={item.section.id}
                                key={item.section.id}
                              >
                                {item.phase.title} / {item.section.title}
                              </option>
                            ))}
                          </select>
                        </label>
                        <div className="st-edit-actions">
                          <Order
                            title={topic.title}
                            index={ti}
                            length={section.topics.length}
                            reorder={(n) =>
                              write((d) =>
                                move(getSection(d, section.id)!.topics, ti, n),
                              )
                            }
                          />
                          <ToolButton
                            label={"Delete topic " + topic.title}
                            onClick={() =>
                              setRemoval({
                                kind: "topic",
                                id: topic.id,
                                title: topic.title,
                                topics: [topic],
                              })
                            }
                          >
                            <Trash2 size={15} />
                          </ToolButton>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <Empty icon={<List />} title="Add your first topic">
                    Use Add topic to start this section.
                  </Empty>
                )
              ) : displayed.length ? (
                displayed.map(renderTopic)
              ) : revision && !flagged.length ? (
                <Empty
                  icon={<CheckCheck />}
                  title="Your revision list is clear"
                >
                  Use the circular arrow beside a topic to revisit it here.
                </Empty>
              ) : crossSection ? (
                <Empty
                  icon={<Search />}
                  title="No matching topics"
                  action={
                    <button className="st-btn" onClick={resetFilters}>
                      <X size={14} /> Clear search and filters
                    </button>
                  }
                >
                  Try a different search or filter.
                </Empty>
              ) : (
                <Empty
                  icon={<CircleCheck />}
                  title={
                    total
                      ? "This section is empty"
                      : "Start with your first topic"
                  }
                  action={addButton}
                >
                  Add a topic you want to study.
                </Empty>
              )}
            </section>
          )}
        </div>
      </div>
      {reviewRow && <QuestionReview
        topic={reviewRow.topic}
        update={patch => setTopic(reviewRow.topic.id, reviewRow.section.id, patch)}
        close={() => setReviewId("")}
      />}
      {removal && (
        <RemovalDialog
          item={removal}
          onClose={() => setRemoval(null)}
          onRemove={remove}
        />
      )}
    </div>
  );
}
