import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import {
  X,
  Terminal,
  ChartNoAxesColumnIncreasing,
  Notebook,
  Layers3,
  ArrowUpRight,
  MoreHorizontal,
} from "lucide-react";
import type { Tracker } from "./model";
import { progress } from "./model";

export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      className="modal"
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modal-inner">
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close dialog" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function cover(t: Tracker) {
  return ["java", "data"].includes(t.theme) ? t.theme : "paper";
}
export function Card({
  t,
  open,
  menu,
  isTemplate = false,
}: {
  t: Tracker;
  open: () => void;
  menu?: () => void;
  isTemplate?: boolean;
}) {
  const theme = cover(t),
    { done, total, percent } = progress(t),
    Icon =
      theme === "java"
        ? Terminal
        : theme === "data"
          ? ChartNoAxesColumnIncreasing
          : Notebook;
  const sections = t.phases.flatMap((phase) => phase.sections);
  const resume =
    sections.find((section) => section.id === t.lastSection) ?? sections[0];
  return (
    <article className={"tracker-row " + theme}>
      <div className="tracker-info">
        <span className="subject-icon">
          <Icon size={18} />
        </span>
        <div className="tracker-name">
          <h3>{t.title}</h3>
          <div className="tracker-meta">
            <span>
              {t.phases.length} {t.phases.length === 1 ? "phase" : "phases"}
            </span>
            <span>
              {total} {total === 1 ? "topic" : "topics"}
            </span>
          </div>
        </div>
      </div>
      {!isTemplate && (
        <>
          <div className="resume-section">
            <small>Study section</small>
            <span>{resume?.title || "No sections yet"}</span>
          </div>
          <div className="tracker-progress">
            <div>
              <span>
                {done} of {total} completed
              </span>
              <b>{percent}%</b>
            </div>
            <div
              className="progress-track"
              role="progressbar"
              aria-label={t.title + " progress"}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
            >
              <i style={{ width: percent + "%" }} />
            </div>
          </div>
        </>
      )}
      <button className="row-action" onClick={open}>
        {isTemplate && <Layers3 size={14} />}
        {isTemplate ? "Use template" : "Continue"}
        <ArrowUpRight size={16} />
      </button>
      {menu && (
        <button
          className="icon row-menu"
          aria-label={"Options for " + t.title}
          onClick={menu}
        >
          <MoreHorizontal size={17} />
        </button>
      )}
    </article>
  );
}
