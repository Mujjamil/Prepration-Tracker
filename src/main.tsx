import PromptBuilder from "./PromptBuilder";
import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef, useMemo } from "react";
import type { User } from "@supabase/supabase-js";
import {
  LayoutGrid,
  Layers3,
  BookOpen,
  Plus,
  RotateCcw,
  Menu,
  CalendarDays,
  ChevronRight,
  PanelLeft,
  CheckCheck,
  Folder,
  Search,
  UserRound,
  LogOut,
  FileText,
  Copy,
  Share2,
  Trash2,
  Pencil,
  Link2,
  LibraryBig,
  Bookmark,
  ArrowLeft,
} from "lucide-react";
import type { Tracker } from "./model";
import { uid, topics, blank, template } from "./model";
import {
  cloud,
  seedDemo,
  listTrackers,
  saveTracker,
  deleteTracker,
  shareTracker,
  revokeShare,
  previewShare,
  copyShare,
} from "./storage";
import { Card, Modal } from "./Elements";
import Auth from "./Auth";
import { ChangePassword, recoveryPath } from "./PasswordRecovery";
import Study from "./Study";
import Import from "./Import";
import "./style.css";
import "./glass.css";
import "./appearance.css";
import ThemePicker from "./ThemePicker";

const builtins = [template("java"), template("data")];
const message = (e: unknown) =>
  e && typeof e === "object" && "message" in e
    ? String(e.message)
    : "Something went wrong. Please try again.";
function route() {
  return location.hash.slice(1) || "home";
}
function go(path: string) {
  location.hash = path;
}
function App() {
  const [page, setPage] = useState(route),
    [items, setItems] = useState<Tracker[]>([]),
    [user, setUser] = useState<User | null>(null),
    [ready, setReady] = useState(!cloud),
    [loaded, setLoaded] = useState(false),
    [loadAttempt, setLoadAttempt] = useState(0),
    [error, setError] = useState("");
  const [recovering, setRecovering] = useState(
    () =>
      location.pathname === recoveryPath ||
      new URLSearchParams(location.hash.slice(1)).get("type") === "recovery",
  );
  const [drawer, setDrawer] = useState(false),
    [query, setQuery] = useState(""),
    [find, setFind] = useState(false),
    [modal, setModal] = useState(""),
    [target, setTarget] = useState<Tracker | null>(null),
    [name, setName] = useState(""),
    [dialogMsg, setDialogMsg] = useState(""),
    [busy, setBusy] = useState(false),
    [url, setUrl] = useState("");
  const [saving, setSaving] = useState(""),
    pending = useRef(new Map<string, Tracker>()),
    working = useRef(false);
  const [shared, setShared] = useState<Tracker | null>(null),
    [sharedErr, setSharedErr] = useState(""),
    [copying, setCopying] = useState(false),
    copyLock = useRef(false);
  const shareToken = location.pathname.match(/^\/share\/([^/]+)/)?.[1],
    [useId, setUseId] = useState(
      new URLSearchParams(location.search).get("use"),
    );
  const [mobile, setMobile] = useState(
    () => matchMedia("(max-width:850px)").matches,
  );
  useEffect(() => {
    const mq = matchMedia("(max-width:850px)");
    const resize = () => setMobile(mq.matches);
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawer(false);
    };
    mq.addEventListener("change", resize);
    window.addEventListener("keydown", escape);
    return () => {
      mq.removeEventListener("change", resize);
      window.removeEventListener("keydown", escape);
    };
  }, []);
  useEffect(() => {
    const onHash = () => {
      setPage(route());
      setDrawer(false);
      setQuery("");
      setFind(false);
    };
    window.addEventListener("hashchange", onHash);
    const sub = cloud?.auth.onAuthStateChange((event, s) => {
      if (event === "PASSWORD_RECOVERY") {
        history.replaceState(null, "", recoveryPath);
        setRecovering(true);
      }
      setUser(s?.user ?? null);
      setReady(true);
    });
    return () => {
      window.removeEventListener("hashchange", onHash);
      sub?.data.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    let active = true;
    if (!ready || recovering) return;
    setLoaded(false);
    setError("");
    if (cloud && !user) {
      setItems([]);
      setLoaded(true);
      return;
    }
    if (!cloud) seedDemo(builtins);
    listTrackers()
      .then((rows) => {
        if (active) {
          setItems(
            rows.sort(
              (a, b) => Number(b.theme === "java") - Number(a.theme === "java"),
            ),
          );
          setLoaded(true);
        }
      })
      .catch((e) => {
        if (active) setError(message(e));
      });
    return () => {
      active = false;
    };
  }, [ready, user?.id, loadAttempt, recovering]);
  useEffect(() => {
    if (!shareToken) return;
    let active = true;
    previewShare(shareToken)
      .then((t) => {
        if (active) setShared(t);
      })
      .catch((e) => {
        if (active) setSharedErr(message(e));
      });
    return () => {
      active = false;
    };
  }, [shareToken]);
  useEffect(() => {
    if (
      !shareToken ||
      !user ||
      !useId ||
      copyLock.current ||
      !loaded ||
      sharedErr
    )
      return;
    copyLock.current = true;
    setCopying(true);
    copyShare(shareToken, useId)
      .then((t) => {
        location.replace("/#study/" + t.id);
      })
      .catch((e) => {
        setSharedErr(message(e));
        copyLock.current = false;
        setCopying(false);
      });
  }, [user, shareToken, useId, loaded, sharedErr]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (pending.current.size) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  async function flush() {
    if (working.current) return;
    working.current = true;
    setSaving("Saving…");
    try {
      while (pending.current.size) {
        const t = pending.current.values().next().value!;
        await saveTracker(t);
        if (pending.current.get(t.id) === t) pending.current.delete(t.id);
      }
      setSaving("Saved");
    } catch (e) {
      setSaving("Save failed · " + message(e));
    } finally {
      working.current = false;
    }
  }
  function change(t: Tracker) {
    setItems((old) => old.map((x) => (x.id === t.id ? t : x)));
    pending.current.set(t.id, t);
    void flush();
  }
  async function create(t: Tracker) {
    await saveTracker(t);
    setItems((old) => [...old.filter((x) => x.id !== t.id), t]);
    setSaving("Saved");
    setDialogMsg("");
    setModal("");
    go("study/" + t.id);
  }
  function dialog(mode: string, t: Tracker | null = null) {
    setTarget(t);
    setModal(mode);
    setDialogMsg("");
    setUrl("");
    setName(t?.title || "");
  }
  async function action(run: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setDialogMsg("");
    try {
      await run();
    } catch (e) {
      setDialogMsg(message(e));
    } finally {
      setBusy(false);
    }
  }
  const all = items.flatMap(topics),
    flagged = all.filter((t) => t.revise).length;
  const current = items.find((t) => t.id === page.split("/")[1]),
    isStudy = page.startsWith("study/") || page.startsWith("review/");
  const nav = recovering
    ? "Reset password"
    : shareToken
      ? "Shared template"
      : isStudy
        ? "Study session"
        : page === "templates"
          ? "Templates"
          : page === "revision"
            ? "Revision"
            : page === "import"
              ? "Import from file"
              : page === "create"
                ? "Create tracker"
                : "My Trackers";
  const results = items.filter((t) =>
    t.title.toLowerCase().includes(query.toLowerCase()),
  );
  function navigate(p: string) {
    if (shareToken || recovering) {
      location.assign("/#" + p);
      return;
    }
    go(p);
    setDrawer(false);
  }
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);
  const newDraft = useMemo(() => blank(), [page]);
  function newTemplate(t: Tracker) {
    dialog("create", structuredClone({ ...t, id: uid() }));
  }
  const controls = (mode: string, t: Tracker) => dialog(mode, t);
  const menuItem = (
    p: string,
    title: string,
    Icon: typeof LayoutGrid,
    count?: number,
  ) => (
    <button
      className={"nav-link " + (p === page ? "selected" : "")}
      onClick={() => navigate(p)}
    >
      <Icon size={19} />
      <span>{title}</span>
      {count !== undefined && <small>{count}</small>}
    </button>
  );
  return (
    <div className="app-frame">
      {drawer && (
        <button
          aria-label="Close navigation"
          className="scrim"
          onClick={() => setDrawer(false)}
        />
      )}
      <aside
        aria-label="Workspace navigation"
        inert={mobile && !drawer}
        className={"rail " + (drawer ? "opened" : "")}
      >
        <a href="/#home" className="brand">
          <img src="/mark.svg" alt="" />
          <span>
            Prepration <em>Tracker</em>
          </span>
        </a>
        <div className="rail-group">
          <div className="rail-label">Workspace</div>
          {menuItem("home", "My Trackers", LayoutGrid)}
          {menuItem("revision", "Revision", RotateCcw, flagged)}
          {menuItem("templates", "Templates", Layers3)}
        </div>
        {!!items.length && (
          <div className="rail-group quick">
            <div className="rail-label">Quick access</div>
            {items.slice(0, 5).map((t) => (
              <button key={t.id} onClick={() => navigate("study/" + t.id)}>
                <i className={"dot " + t.theme} />
                <span>{t.title}</span>
              </button>
            ))}
          </div>
        )}
        <div className="profile">
          <div className="avatar">
            <UserRound size={19} />
          </div>
          <div>
            <strong>
              {user?.email?.split("@")[0] ||
                (!cloud ? "Local workspace" : "Study workspace")}
            </strong>
            <small>{cloud ? "Personal account" : "On this device"}</small>
          </div>
          {cloud && user && (
            <button
              className="icon"
              aria-label="Sign out"
              onClick={() =>
                void action(async () => {
                  if (pending.current.size)
                    throw Error("Retry unsaved changes before signing out.");
                  const r = await cloud!.auth.signOut();
                  if (r.error) throw r.error;
                  location.assign("/");
                })
              }
            >
              <LogOut size={16} />
            </button>
          )}
        </div>
      </aside>
      <main className="main-shell" inert={mobile && drawer}>
        <header className="topbar">
          <button
            className="mobile-menu icon"
            aria-label="Open navigation"
            onClick={() => setDrawer(true)}
          >
            <Menu />
          </button>
          <div className="crumb">
            <PanelLeft size={16} />
            <span>Workspace</span>
            <ChevronRight size={13} />
            <strong>{nav}</strong>
          </div>
          <div className="header-tools">
            <div className="top-date">
              <CalendarDays size={15} />
              {new Date().toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </div>
            <ThemePicker />
          </div>
        </header>
        <div className="workspace">
          {!modal && dialogMsg && (
            <p className="notice" role="status">
              {dialogMsg}
            </p>
          )}
          {saving && (isStudy || saving.startsWith("Save failed")) && (
            <div role="status" className="save-status">
              {saving}
              {saving.startsWith("Save failed") && (
                <button onClick={flush}>Retry</button>
              )}
            </div>
          )}
          {recovering ? (
            ready ? (
              <ChangePassword email={user?.email} />
            ) : (
              <p>Checking reset link…</p>
            )
          ) : shareToken ? (
            <section className="panel share-preview">
              <div className="eyeline">
                <Layers3 size={15} />
                Shared template
              </div>
              <h1>{shared?.title || "Shared tracker"}</h1>
              {sharedErr ? (
                <>
                  <p role="alert">{sharedErr}</p>
                  <button
                    className="secondary"
                    onClick={() => location.reload()}
                  >
                    Retry
                  </button>
                </>
              ) : !shared ? (
                <p>Loading template…</p>
              ) : (
                <>
                  <p>
                    {shared.phases.length} phases · {topics(shared).length}{" "}
                    topics
                  </p>
                  {useId && ready && !user ? (
                    <Auth />
                  ) : (
                    <button
                      className="primary"
                      disabled={copying || !ready}
                      onClick={() => {
                        const id = useId || uid();
                        history.replaceState(
                          null,
                          "",
                          "/share/" + shareToken + "?use=" + id,
                        );
                        setUseId(id);
                      }}
                    >
                      {copying ? "Creating your copy…" : "Use this tracker"}
                    </button>
                  )}
                  {shared.phases.map((p) => (
                    <details open key={p.id}>
                      <summary>{p.title}</summary>
                      {p.sections.map((s) => (
                        <section key={s.id}>
                          <h3>{s.title}</h3>
                          {s.topics.map((t) => (
                            <p key={t.id}>
                              {t.number} {t.title} {t.starred ? "★" : ""}
                            </p>
                          ))}
                        </section>
                      ))}
                    </details>
                  ))}
                </>
              )}
            </section>
          ) : !ready ? (
            <p>Loading workspace…</p>
          ) : cloud && !user ? (
            <Auth />
          ) : error ? (
            <div className="panel" role="alert">
              {error}
              <button
                className="secondary"
                onClick={() => setLoadAttempt((x) => x + 1)}
              >
                Retry loading
              </button>
            </div>
          ) : !loaded ? (
            <p>Loading trackers…</p>
          ) : isStudy && current ? (
            <Study
              key={current.id + page.split("/")[0]}
              tracker={current}
              change={change}
              onBack={() => go("home")}
              onShare={() => dialog("share", current)}
              initialRevision={page.startsWith("review/")}
            />
          ) : page === "import" ? (
            <>
              <button className="back" onClick={() => go("create")}>
                <ArrowLeft size={15} />
                Create tracker
              </button>
              <Import onCreate={create} />
            </>
          ) : page === "create" || page === "templates" ? (
            <>
              <div className="page-head">
                <div>
                  <div className="eyeline">
                    <Layers3 size={14} />
                    Template library
                  </div>
                  <h1>{nav}</h1>
                  <p>Choose a starting point for your study sessions.</p>
                </div>
              </div>
              <div className="cards">
                {builtins.map((t) => (
                  <Card
                    key={t.id}
                    t={t}
                    isTemplate
                    open={() => newTemplate(t)}
                  />
                ))}
              </div>
              <PromptBuilder />
              <div className="create-tools">
                <button
                  onClick={() => {
                    dialog("scratch", newDraft);
                    setName("");
                  }}
                >
                  <Plus />
                  <span>
                    <strong>Start from scratch</strong>
                    <small>Build a tracker for any subject.</small>
                  </span>
                  <ChevronRight />
                </button>
                <button onClick={() => go("import")}>
                  <FileText />
                  <span>
                    <strong>Import from file</strong>
                    <small>Upload .txt or .textClipping, or paste your study list.</small>
                  </span>
                  <ChevronRight />
                </button>
              </div>
            </>
          ) : page === "revision" ? (
            <>
              <div className="page-head">
                <div>
                  <div className="eyeline">
                    <Bookmark size={14} />
                    Study workspace
                  </div>
                  <h1>Revision</h1>
                  <p>
                    {flagged} {flagged === 1 ? "topic" : "topics"} flagged to
                    revisit across your trackers.
                  </p>
                </div>
              </div>
              {flagged ? (
                items
                  .filter((t) => topics(t).some((x) => x.revise))
                  .map((t) => (
                    <div className="panel revision-item" key={t.id}>
                      <div>
                        <h3>{t.title}</h3>
                        <p>
                          {topics(t)
                            .filter((x) => x.revise)
                            .map((x) => x.title)
                            .join(" · ")}
                        </p>
                      </div>
                      <button
                        className="secondary"
                        onClick={() => go("review/" + t.id)}
                      >
                        Review topics
                      </button>
                    </div>
                  ))
              ) : (
                <div className="empty">
                  <Bookmark />
                  <h3>Your revision list is clear</h3>
                  <p>Choose “Revise again” on a topic to find it here.</p>
                  <button className="secondary" onClick={() => go("home")}>
                    My Trackers
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="page-head">
                <div>
                  <div className="eyeline">
                    <span className="tiny-mark" />
                    Study workspace
                  </div>
                  <h1 className="dashboard-title">My Trackers</h1>
                  <p>Pick up where you left off, or start something new.</p>
                </div>
                <button className="primary" onClick={() => go("create")}>
                  <Plus size={17} />
                  Create tracker
                </button>
              </div>
              <section className="overview">
                <div className="overview-content">
                  <div className="overview-kicker">
                    <span /> Workspace snapshot
                  </div>
                  <h2>Study overview</h2>
                  <div className="metrics">
                    {[
                      [LibraryBig, items.length, "Trackers"],
                      [
                        CheckCheck,
                        all.filter((t) => t.done).length,
                        "Topics completed",
                      ],
                      [Bookmark, flagged, "To revise"],
                    ].map(([I, n, label]) => {
                      const Icon = I as typeof Folder;
                      return (
                        <div className="metric" key={String(label)}>
                          <strong>{String(n).padStart(2, "0")}</strong>
                          <span>
                            <Icon size={14} />
                            {String(label)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
              <section className="collection">
                <div className="collection-head">
                  <h2>
                    Your collection <span>{items.length}</span>
                  </h2>
                  <div>
                    <button
                      className="icon"
                      aria-label="Search trackers"
                      onClick={() => {
                        setFind(!find);
                        setQuery("");
                      }}
                    >
                      <Search size={17} />
                    </button>
                    <button className="browse" onClick={() => go("templates")}>
                      <Layers3 size={15} />
                      Browse templates
                    </button>
                  </div>
                </div>
                {find && (
                  <input
                    className="collection-search"
                    autoFocus
                    aria-label="Search trackers by title"
                    placeholder="Search trackers by title…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                )}
                <div className="cards">
                  {results.map((t) => (
                    <Card
                      key={t.id}
                      t={t}
                      open={() => go("study/" + t.id)}
                      menu={() => controls("options", t)}
                    />
                  ))}
                </div>
                {!results.length && (
                  <div className="empty">
                    <BookOpen />
                    <h3>
                      {query
                        ? "No matching trackers"
                        : "Create your first tracker"}
                    </h3>
                    <p>
                      {query
                        ? "Try a different title."
                        : "Choose a template or import your study notes to begin."}
                    </p>
                    {!query && (
                      <button className="primary" onClick={() => go("create")}>
                        Create tracker
                      </button>
                    )}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </main>
      {modal && target && (
        <Modal
          title={
            (
              {
                options: "Tracker options",
                share: "Share as template",
                rename: "Rename tracker",
                duplicate: "Duplicate tracker",
                delete: "Delete tracker?",
                scratch: "Start from scratch",
                create: "Create tracker",
              } as Record<string, string>
            )[modal]
          }
          close={() => {
            if (!busy) {
              setModal("");
              setDialogMsg("");
            }
          }}
        >
          {modal === "options" ? (
            <>
              <p>{target.title}</p>
              <div className="option-list">
                {[
                  [Pencil, "Rename", "rename"],
                  [Copy, "Duplicate", "duplicate"],
                  [Share2, "Share as template", "share"],
                  [Trash2, "Delete", "delete"],
                ].map(([I, l, m]) => {
                  const Icon = I as typeof Plus;
                  return (
                    <button
                      key={String(m)}
                      onClick={() => {
                        dialog(
                          String(m),
                          m === "duplicate" ? { ...target, id: uid() } : target,
                        );
                        if (m === "duplicate")
                          setName(target.title + " (copy)");
                      }}
                    >
                      <Icon size={16} />
                      {String(l)}
                    </button>
                  );
                })}
              </div>
            </>
          ) : modal === "share" ? (
            <>
              <p>
                Anyone with the link can copy the structure and priority stars.
                Your notes and study progress stay private.
              </p>
              {!cloud ? (
                <div className="notice">
                  Template sharing is available in an account workspace with
                  Supabase connected.
                </div>
              ) : (
                <>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() =>
                      action(async () => {
                        if (pending.current.has(target.id))
                          throw Error(
                            "Finish saving your changes before sharing.",
                          );
                        const token = await shareTracker(target.id);
                        setUrl(location.origin + "/share/" + token);
                      })
                    }
                  >
                    <Link2 size={16} />
                    {url ? "Show link" : "Get share link"}
                  </button>
                  {url && (
                    <label>
                      Template link
                      <input
                        readOnly
                        value={url}
                        onFocus={(e) => e.target.select()}
                      />
                      <button
                        className="secondary"
                        onClick={() =>
                          action(async () => {
                            await navigator.clipboard.writeText(url);
                            setDialogMsg("Link copied.");
                          })
                        }
                      >
                        Copy link
                      </button>
                    </label>
                  )}
                  <button
                    className="text-btn"
                    disabled={busy}
                    onClick={() =>
                      action(async () => {
                        await revokeShare(target.id);
                        setUrl("");
                        setDialogMsg(
                          "Link revoked. Existing copies are still available.",
                        );
                      })
                    }
                  >
                    Revoke link
                  </button>
                </>
              )}
            </>
          ) : modal === "delete" ? (
            <>
              <p>
                Delete “{target.title}” and its {topics(target).length} topics,
                including all saved notes and code examples?
              </p>
              <button
                disabled={busy}
                className="danger"
                onClick={() =>
                  action(async () => {
                    if (pending.current.has(target.id))
                      throw Error("Finish saving this tracker first.");
                    await deleteTracker(target.id);
                    setItems((old) => old.filter((t) => t.id !== target.id));
                    setModal("");
                  })
                }
              >
                Delete tracker
              </button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void action(async () => {
                  if (!name.trim()) throw Error("Enter a tracker name.");
                  const t = { ...target, title: name.trim() };
                  if (modal === "rename") {
                    change(t);
                    setModal("");
                  } else await create(t);
                });
              }}
            >
              <label>
                Tracker name
                <input
                  autoFocus
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. System design"
                />
              </label>
              <button disabled={busy} className="primary">
                {busy
                  ? "Saving…"
                  : modal === "rename"
                    ? "Save name"
                    : modal === "duplicate"
                      ? "Duplicate tracker"
                      : "Create tracker"}
              </button>
            </form>
          )}
          {dialogMsg && <p role="status">{dialogMsg}</p>}
        </Modal>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
