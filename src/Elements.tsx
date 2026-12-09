import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import {
  X,
  Terminal,
  ChartNoAxesColumnIncreasing,
  Notebook,
  ArrowUpRight,
  Layers3,
  MoreHorizontal,
  BookOpen,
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
  return (
    <article className={"tracker-card " + theme}>
      <div
        className="cover"
        style={{ backgroundImage: "url(/" + theme + ".png)" }}
      >
        <div className="discipline">
          <Icon size={16} />
          {theme === "java"
            ? "DEVELOPMENT"
            : theme === "data"
              ? "ANALYTICS"
              : "STUDY NOTES"}
        </div>
      </div>
      <div className="card-body">
        <div className="card-heading">
          <h3 className="min-w-0 wrap-anywhere">{t.title}</h3>
          {menu && (
            <button
              className="icon"
              aria-label={"Options for " + t.title}
              onClick={menu}
            >
              <MoreHorizontal size={20} />
            </button>
          )}
        </div>
        <div className="meta">
          <Layers3 size={14} />
          {t.phases.length} phases<span>·</span>
          {total} topics
        </div>
        {!isTemplate && (
          <>
            <div className="progress-label">
              <span>
                {done} of {total} completed
              </span>
              <b>{percent}%</b>
            </div>
            <div
              className="bar"
              role="progressbar"
              aria-label={t.title + " progress"}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
            >
              <i style={{ width: percent + "%" }} />
            </div>
          </>
        )}
        <button className="card-action" onClick={open}>
          {isTemplate ? <Layers3 size={16} /> : <BookOpen size={16} />}{" "}
          {isTemplate ? "Use template" : "Continue"}
          <ArrowUpRight size={15} />
        </button>
      </div>
    </article>
  );
}
