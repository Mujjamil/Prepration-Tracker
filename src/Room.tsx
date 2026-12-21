import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  LockKeyhole,
  Timer,
  Infinity as InfinityIcon,
  Check,
  Trash2,
  Paperclip,
  Music,
  Play,
  Image as PhotoIcon,
  Download,
  FileText,
  FolderOpen,
  LoaderCircle,
  Send,
  X,
  Smile,
  MoonStar,
  ArrowRight,
} from "lucide-react";
import { cloud } from "./storage";
import "./room.css";
import {
  acceptedDocuments,
  acceptedImages,
  acceptedAudio,
  audioType,
  matchesAudio,
  imageType,
  matchesImage,
  validDocument,
  documentLimit,
  type RoomDocument,
} from "./documents";

function encodeFile(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function PhotoDraft({ file }: { file: File }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return src ? (
    <img className="room-draft-photo" src={src} alt="Selected image" />
  ) : null;
}

function ChatPhoto({
  doc,
  token,
  close,
}: {
  doc: RoomDocument;
  token: string;
  close: () => void;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const viewer = useRef<HTMLDialogElement>(null);
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let stopped = false;
    let url = "";
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      request("download", { token, document_id: doc.id })
        .then((result) => {
          if (stopped) return;
          if (result.status === "locked") return close();
          if (!result.content) throw Error();
          const data = atob(result.content);
          if (data.length !== doc.size || !matchesImage(doc.name, data))
            throw Error();
          const bytes = Uint8Array.from(data, (c) => c.charCodeAt(0));
          url = URL.createObjectURL(
            new Blob([bytes], { type: imageType(doc.name) }),
          );
          setSrc(url);
        })
        .catch(() => {
          if (!stopped) setFailed(true);
        });
    });
    observer.observe(holder.current!);
    return () => {
      stopped = true;
      observer.disconnect();
      if (url) URL.revokeObjectURL(url);
    };
  }, [doc.id, token, attempt]);
  return (
    <div ref={holder} className="room-photo">
      {failed ? (
        <button
          type="button"
          onClick={() => {
            setSrc("");
            setFailed(false);
            retry((n) => n + 1);
          }}
        >
          Retry image
        </button>
      ) : src ? (
        <>
          <button
            type="button"
            aria-label={"View " + doc.name}
            onClick={() => viewer.current?.showModal()}
          >
            <img src={src} alt={doc.name} onError={() => setFailed(true)} />
          </button>
          <dialog
            className="photo-viewer"
            aria-label="Image preview"
            ref={viewer}
            onClick={(e) => {
              if (e.target === viewer.current) viewer.current.close();
            }}
          >
            <img src={src} alt={doc.name} />
            <div>
              <b dir="auto">{doc.name}</b>
              <a aria-label={"Save " + doc.name} href={src} download={doc.name}>
                <Download size={20} />
              </a>
              <button
                type="button"
                aria-label="Close image"
                onClick={() => viewer.current?.close()}
              >
                <X size={20} />
              </button>
            </div>
          </dialog>
        </>
      ) : (
        <LoaderCircle
          className="file-spin"
          size={18}
          aria-label="Loading image"
        />
      )}
    </div>
  );
}

function ChatAudio({
  doc,
  token,
  close,
}: {
  doc: RoomDocument;
  token: string;
  close: () => void;
}) {
  const player = useRef<HTMLAudioElement>(null);
  const [state, setState] = useState<
    "idle" | "loading" | "ready" | "failed" | "unsupported"
  >("idle");
  useEffect(() => {
    const el = player.current!;
    return () => {
      el.pause();
      if (el.src) URL.revokeObjectURL(el.src);
      el.removeAttribute("src");
      el.load();
    };
  }, []);
  async function play() {
    setState("loading");
    try {
      const result = await request("download", { token, document_id: doc.id });
      const el = player.current;
      if (!el) return;
      if (result.status === "locked") return close();
      if (!result.content) throw Error();
      const data = atob(result.content);
      if (data.length !== doc.size || !matchesAudio(doc.name, data))
        throw Error();
      const bytes = Uint8Array.from(data, (c) => c.charCodeAt(0));
      el.src = URL.createObjectURL(
        new Blob([bytes], { type: audioType(doc.name) }),
      );
      setState("ready");
      // Browsers that require another gesture still show native controls.
      await el.play().catch(() => {});
    } catch {
      setState("failed");
    }
  }
  return (
    <div className="room-audio">
      <audio
        controls
        hidden={state !== "ready"}
        aria-label={doc.name}
        ref={player}
        onError={() => setState("unsupported")}
        onPlay={(e) => {
          const el = e.currentTarget;
          el.closest(".room-history")
            ?.querySelectorAll("audio")
            .forEach((other) => {
              if (other !== el) other.pause();
            });
        }}
      />
      {state === "unsupported" ? (
        <small>Playback unavailable. Download to listen.</small>
      ) : (
        state !== "ready" && (
          <button
            type="button"
            disabled={state === "loading"}
            onClick={play}
            aria-label={"Play " + doc.name}
          >
            {state === "loading" ? (
              <LoaderCircle size={16} className="file-spin" />
            ) : (
              <Play size={15} fill="currentColor" />
            )}
            {state === "failed"
              ? "Retry audio"
              : state === "loading"
                ? "Loading…"
                : "Play audio"}
          </button>
        )
      )}
    </div>
  );
}

function FileInfo({ file }: { file: Pick<RoomDocument, "name" | "size"> }) {
  return (
    <>
      {imageType(file.name) ? (
        file instanceof File ? (
          <PhotoDraft file={file} />
        ) : (
          <PhotoIcon size={21} />
        )
      ) : audioType(file.name) ? (
        <Music size={21} />
      ) : (
        <FileText size={21} />
      )}
      <span>
        <b dir="auto">{file.name}</b>
        <small>
          {file.name.split(".").pop()?.toUpperCase()} ·{" "}
          {file.size >= 1048576
            ? (file.size / 1048576).toFixed(1) + " MB"
            : Math.ceil(file.size / 1024) + " KB"}
        </small>
      </span>
    </>
  );
}

type Message = { id: number; mine: boolean; body: string; sent: string };
type Result = {
  status?: string;
  autoDelete?: boolean;
  clearVersion?: number;
  token?: string;
  messages?: Message[];
  unread?: boolean;
  id?: number;
  documents?: RoomDocument[];
  content?: string;
};

const preview =
  import.meta.env.DEV &&
  !cloud &&
  ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
const client = preview ? crypto.randomUUID() : "";
let readThrough = 0;

async function request(action: string, args = {}): Promise<Result> {
  if (preview) {
    if ("through_id" in args)
      readThrough = Math.max(readThrough, Number(args.through_id));
    const response = await fetch("/__local_room", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client,
        action,
        through_id: readThrough,
        ...args,
      }),
    });
    if (!response.ok) throw Error();
    return response.json();
  }
  const { data, error } = await cloud!.rpc(
    ["documents", "download", "upload"].includes(action)
      ? "prep_document"
      : "prep_room",
    { action, ...args },
  );
  if (error) throw error;
  return data;
}

export default function Room({
  signedIn,
  children,
}: {
  signedIn: boolean;
  children: ReactNode;
}) {
  signedIn = signedIn || preview;
  const taps = useRef<number[]>([]);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(false);
  useEffect(() => {
    if (!signedIn || open) return;
    let stopped = false;
    async function check() {
      if (document.hidden) return;
      try {
        const result = await request("unread");
        if (!stopped) setUnread(!!result.unread);
      } catch {
        /* Keep background checks silent. */
      }
    }
    void check();
    const timer = setInterval(check, 20000);
    document.addEventListener("visibilitychange", check);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [signedIn, open]);

  return (
    <>
      <button
        className="appearance-mark"
        aria-label="Appearance icon"
        onClick={() => {
          const now = Date.now();
          taps.current = [...taps.current.filter((t) => now - t < 2500), now];
          if (taps.current.length === 3) {
            taps.current = [];
            setOpen(true);
          }
        }}
      >
        {children}
        {unread && <i className="room-dot" />}
      </button>
      {open &&
        createPortal(
          <Panel signedIn={signedIn} close={() => setOpen(false)} />,
          document.body,
        )}
    </>
  );
}

type ClearAction = "clear_now" | "expire_24h" | "keep";
const clearOptions = {
  keep: {
    title: "Keep until cleared",
    detail:
      "Keep remaining and new messages until either of you clears the chat.",
    confirm: "Keep messages",
  },
  expire_24h: {
    title: "After 24 hours",
    detail:
      "Each message and attachment disappears 24 hours after it was sent. Anything already 24 hours old will be permanently deleted now.",
    confirm: "Enable 24-hour deletion",
  },
  clear_now: {
    title: "Clear chat now",
    detail:
      "Permanently delete all messages, images, audio and documents for both of you. This cannot be undone. The timer setting stays the same.",
    confirm: "Clear for both",
  },
};

function HistorySettings({
  enabled,
  busy,
  apply,
  back,
}: {
  enabled: boolean | null;
  busy: boolean;
  apply: (action: ClearAction) => void;
  back: () => void;
}) {
  const [choice, setChoice] = useState<ClearAction | null>(null);
  const option = choice && clearOptions[choice];
  return (
    <div className="room-history room-settings">
      {choice && option ? (
        <>
          <h3>{option.title}?</h3>
          <p>{option.detail}</p>
          <p>
            This affects both people. Copies already downloaded stay on your
            devices.
          </p>
          <button
            className={choice === "keep" ? "room-primary" : "danger-confirm"}
            disabled={busy}
            onClick={() => apply(choice)}
          >
            {busy ? "Saving…" : option.confirm}
          </button>
          <button
            className="files-back"
            disabled={busy}
            onClick={() => setChoice(null)}
          >
            Cancel
          </button>
        </>
      ) : (
        <>
          <h3>Chat history</h3>
          <p>Either person can change this for both of you.</p>
          {enabled === null ? (
            <p>Waiting for the room settings…</p>
          ) : (
            <>
              {(["keep", "expire_24h"] as const).map((action) => {
                const active = enabled === (action === "expire_24h");
                return (
                  <button
                    key={action}
                    className="retention-option"
                    aria-pressed={active}
                    disabled={busy}
                    onClick={() => {
                      if (!active) setChoice(action);
                    }}
                  >
                    {action === "keep" ? (
                      <InfinityIcon size={19} />
                    ) : (
                      <Timer size={19} />
                    )}
                    <span>{clearOptions[action].title}</span>
                    {active && <Check size={18} />}
                  </button>
                );
              })}
              <p>
                {enabled
                  ? "The timer starts when each message is sent."
                  : "Messages and files stay until someone clears them."}
              </p>
              <button
                className="retention-option clear-now"
                disabled={busy}
                onClick={() => setChoice("clear_now")}
              >
                <Trash2 size={18} /> Clear chat now
              </button>
            </>
          )}
          <button className="files-back" disabled={busy} onClick={back}>
            Back to chat
          </button>
        </>
      )}
    </div>
  );
}

function Panel({ signedIn, close }: { signedIn: boolean; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const ticket = useRef("");
  const seen = useRef(0);
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);
  const audioChooser = useRef<HTMLInputElement>(null);
  const photoChooser = useRef<HTMLInputElement>(null);
  const chooser = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [files, setFiles] = useState<RoomDocument[]>([]);
  const [settings, setSettings] = useState(false);
  const [autoDelete, setAutoDelete] = useState<boolean | null>(null);
  const [version, setVersion] = useState(0);
  const [library, setLibrary] = useState(false);
  const [downloading, setDownloading] = useState<number | null>(null);
  const [fileError, setFileError] = useState("");
  function receive(result: Result) {
    if (result.messages) setMessages(result.messages);
    if (typeof result.autoDelete === "boolean")
      setAutoDelete(result.autoDelete);
    if (result.clearVersion !== undefined && version !== result.clearVersion) {
      setFiles([]);
      setVersion(result.clearVersion);
      setFileError("");
    }
  }
  async function changeHistory(action: ClearAction) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await request(action, { token: ticket.current });
      if (result.status === "locked") return close();
      if (!result.messages || result.autoDelete === undefined) throw Error();
      receive(result);
      setSettings(false);
    } catch {
      setError(
        "Couldn’t confirm the change. Check the shared setting before retrying.",
      );
    } finally {
      setBusy(false);
    }
  }
  const unlocked = messages !== null;
  const latest = messages?.at(-1)?.id ?? 0;

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const hide = () => {
      if (document.hidden) close();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", close);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", close);
      el.close();
      if (ticket.current)
        void request("lock", { token: ticket.current }).catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!unlocked || busy) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function sync() {
      try {
        const result = await request("sync", {
          token: ticket.current,
          through_id: seen.current,
        });
        if (stopped) return;
        if (!result.messages) return close();
        receive(result);
        setOffline(false);
      } catch {
        if (!stopped) setOffline(true);
      }
      if (!stopped) timer = setTimeout(sync, 3000);
    }
    void sync();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [unlocked, busy, version]);

  useEffect(() => {
    const el = log.current;
    if (!el || !latest || library || settings) return;
    el.scrollTop = el.scrollHeight;
    if (seen.current === latest) return;
    seen.current = latest;
    void request("sync", { token: ticket.current, through_id: latest }).catch(
      () => {},
    );
  }, [latest, library, files, settings]);

  const newestFile = files[0]?.id ?? 0;
  useEffect(() => {
    if (!unlocked || (!latest && !library)) return;
    let stopped = false;
    request("documents", { token: ticket.current, document_id: newestFile })
      .then((result) => {
        if (stopped) return;
        if (result.status === "locked") return close();
        const incoming = result.documents;
        if (!incoming) throw Error();
        if (incoming.length) setFiles((old) => [...incoming, ...old]);
        setFileError("");
      })
      .catch(() => {
        if (!stopped)
          setFileError(
            "Couldn’t load shared files. Reopen the folder to retry.",
          );
      });
    return () => {
      stopped = true;
    };
  }, [unlocked, latest, library, version]);

  async function download(doc: RoomDocument) {
    if (downloading !== null) return;
    setDownloading(doc.id);
    setError("");
    try {
      const result = await request("download", {
        token: ticket.current,
        document_id: doc.id,
      });
      if (!dialog.current?.open) return;
      if (result.status === "locked") return close();
      if (!result.content || !validDocument(doc.name, doc.size)) throw Error();
      const bytes = Uint8Array.from(atob(result.content), (c) =>
        c.charCodeAt(0),
      );
      if (bytes.length !== doc.size) throw Error();
      const url = URL.createObjectURL(
        new Blob([bytes], { type: "application/octet-stream" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = doc.name;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      setError("Couldn’t download the file. Please try again.");
    } finally {
      setDownloading(null);
    }
  }
  function fileButton(doc: RoomDocument) {
    return (
      <button
        key={doc.id}
        type="button"
        className="room-file"
        aria-label={"Download " + doc.name}
        disabled={downloading !== null}
        onClick={() => void download(doc)}
      >
        <FileInfo file={doc} />
        {downloading === doc.id ? (
          <LoaderCircle className="file-spin" size={18} />
        ) : (
          <Download size={18} />
        )}
      </button>
    );
  }
  async function chooseFile(field: HTMLInputElement) {
    const selected = field.files?.[0];
    field.value = "";
    if (!selected) return;
    setFile(null);
    if (!validDocument(selected.name, selected.size)) {
      setError(
        selected.size > documentLimit
          ? "Choose a file up to 5 MB."
          : !selected.size
            ? "This file is empty."
            : "Choose a supported document, image or audio file with a short filename.",
      );
      return;
    }
    if (audioType(selected.name)) {
      setBusy(true);
      try {
        const header = new Uint8Array(
          await selected.slice(0, 12).arrayBuffer(),
        );
        if (!matchesAudio(selected.name, String.fromCharCode(...header)))
          throw Error();
      } catch {
        setError(
          "This audio couldn’t be read. Choose an MP3, M4A, WAV, AAC, OGG, Opus or FLAC file.",
        );
        return;
      } finally {
        setBusy(false);
      }
    }
    if (imageType(selected.name)) {
      setBusy(true);
      const url = URL.createObjectURL(selected);
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        const header = String.fromCharCode(
          ...new Uint8Array(await selected.slice(0, 12).arrayBuffer()),
        );
        if (!matchesImage(selected.name, header)) throw Error();
      } catch {
        setError(
          "This image couldn’t be read. Choose a valid JPG, PNG, WebP or GIF.",
        );
        return;
      } finally {
        URL.revokeObjectURL(url);
        setBusy(false);
      }
    }
    setError("");
    setFile(selected);
  }
  async function submit() {
    if (busy || (!value.trim() && !file) || !signedIn) return;
    setBusy(true);
    setError("");
    try {
      if (!unlocked) {
        const result = await request("unlock", { pin: value });
        setValue("");
        if (!result.token) {
          setError(
            result.status === "full"
              ? "Two windows are already connected."
              : result.status === "wait"
                ? "Try again in five minutes."
                : "Check your account and passcode.",
          );
          return;
        }
        ticket.current = result.token;
        setMessages([]);
      } else if (file) {
        const content = await encodeFile(file);
        if (!dialog.current?.open) return;
        const result = await request("upload", {
          token: ticket.current,
          filename: file.name,
          content,
          message: value.trim(),
        });
        if (result.status === "locked") return close();
        if (result.status === "full")
          return setError(
            "Attachment storage is full (100 MB or 1,000 files).",
          );
        if (!result.id)
          return setError(
            "Couldn’t send this file. Check its format and size.",
          );
        setFile(null);
        setValue("");
      } else {
        const result = await request("send", {
          token: ticket.current,
          message: value.trim(),
          through_id: seen.current,
        });
        if (!result.messages) return close();
        receive(result);
        setValue("");
      }
    } catch {
      setError(
        unlocked
          ? "Couldn’t confirm delivery. Check before retrying."
          : "Room unavailable. Check your connection or setup.",
      );
    } finally {
      setBusy(false);
    }
  }

  const input = useRef<HTMLTextAreaElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [picking, setPicking] = useState(false);
  const [category, setCategory] = useState(0);
  const [limit, setLimit] = useState(false);
  function insert(emoji: string) {
    const field = input.current!;
    const start = field.selectionStart;
    const next =
      value.slice(0, start) + emoji + value.slice(field.selectionEnd);
    if (next.length > 2000) {
      setLimit(true);
      return;
    }
    setLimit(false);
    setValue(next);
    requestAnimationFrame(() =>
      field.setSelectionRange(start + emoji.length, start + emoji.length),
    );
  }
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  return (
    <dialog
      ref={dialog}
      className={unlocked ? "prep-room chatting" : "prep-room"}
      onCancel={(e) => {
        if (settings) {
          e.preventDefault();
          if (!busy) setSettings(false);
        } else if (library) {
          e.preventDefault();
          setLibrary(false);
        } else if (picking) {
          e.preventDefault();
          setPicking(false);
          toggle.current?.focus();
        } else close();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
      aria-labelledby="room-title"
    >
      <section
        className="room-shell"
        onPointerDown={(e) => {
          if (!(e.target as Element).closest(".emoji-tray,.emoji-toggle"))
            setPicking(false);
        }}
      >
        <header className="room-cover">
          {unlocked && (
            <div>
              <h2 id="room-title">Study chat</h2>
              <span>
                <LockKeyhole size={12} />
                {autoDelete
                  ? "24h auto-delete"
                  : preview
                    ? "Local preview"
                    : "Private room"}
              </span>
            </div>
          )}
          {unlocked && (
            <button
              type="button"
              className="room-clock"
              aria-label="Chat history settings"
              aria-expanded={settings}
              title="Chat history settings"
              disabled={busy}
              onClick={() => {
                setSettings(!settings);
                setPicking(false);
                setLibrary(false);
                setError("");
              }}
            >
              <Timer size={18} />
            </button>
          )}
          {unlocked && (
            <button
              className="room-library"
              type="button"
              aria-label="Shared documents, images and audio"
              aria-expanded={library}
              title="Shared documents, images and audio"
              onClick={() => {
                setSettings(false);
                setLibrary(!library);
                setPicking(false);
              }}
            >
              <FolderOpen size={18} />
            </button>
          )}
          <button type="button" aria-label="Close room" onClick={close}>
            <X size={18} />
          </button>
        </header>
        {!unlocked && (
          <div className="room-welcome">
            <span>
              <LockKeyhole size={22} />
            </span>
            <h2 id="room-title">Private room</h2>
            <p>
              {signedIn
                ? "Enter your four-digit passcode."
                : "Sign in to a connected workspace to use this room."}
            </p>
          </div>
        )}
        {settings && (
          <HistorySettings
            enabled={autoDelete}
            busy={busy}
            apply={changeHistory}
            back={() => setSettings(false)}
          />
        )}
        {library && (
          <div className="room-history room-files">
            <h3>Shared documents, images and audio</h3>
            {fileError ? (
              <p>{fileError}</p>
            ) : files.length ? (
              files.map(fileButton)
            ) : (
              <p>No files shared yet.</p>
            )}
          </div>
        )}
        {messages && (
          <div
            hidden={library || settings}
            ref={log}
            className="room-history"
            role="log"
            aria-label="Conversation"
          >
            {!messages.length && !offline && (
              <div className="room-empty">
                <div>
                  <MoonStar size={34} strokeWidth={1.5} />
                </div>
                <h3>What are you studying today?</h3>
                <p>Share a goal or send a little encouragement.</p>
                <div>
                  {["👋", "📚", "💜"].map((em) => (
                    <button
                      key={em}
                      onClick={() => {
                        insert(em);
                        input.current?.focus();
                      }}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) => {
              const doc = files.find((f) => f.id === m.id);
              const date = new Date(m.sent);
              const day = date.toDateString();
              const divider =
                !i || new Date(messages[i - 1].sent).toDateString() !== day;
              const label =
                day === today.toDateString()
                  ? "Today"
                  : day === yesterday.toDateString()
                    ? "Yesterday"
                    : date.toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      });
              return (
                <Fragment key={m.id}>
                  {divider && <div className="room-day">{label}</div>}
                  <div className={m.mine ? "room-line mine" : "room-line"}>
                    <div dir="auto" className="room-bubble">
                      {doc && imageType(doc.name) && (
                        <ChatPhoto
                          doc={doc}
                          token={ticket.current}
                          close={close}
                        />
                      )}
                      {doc && fileButton(doc)}
                      {doc && audioType(doc.name) && (
                        <ChatAudio
                          doc={doc}
                          token={ticket.current}
                          close={close}
                        />
                      )}
                      {doc?.name === m.body ? null : m.body}
                    </div>
                    <time dateTime={m.sent}>
                      {date.toLocaleTimeString(undefined, {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </time>
                  </div>
                </Fragment>
              );
            })}
          </div>
        )}
        {offline && <p className="room-alert">Reconnecting…</p>}
        {error && (
          <p className="room-alert" role="alert">
            {error}
          </p>
        )}
        {library && (
          <button className="files-back" onClick={() => setLibrary(false)}>
            Back to chat
          </button>
        )}
        {signedIn && !library && !settings && (
          <form
            className={unlocked ? "room-compose" : "room-unlock"}
            onSubmit={(e) => {
              e.preventDefault();
              setPicking(false);
              void submit();
            }}
          >
            {unlocked ? (
              <>
                {picking && (
                  <div
                    className="emoji-tray"
                    role="group"
                    aria-label="Choose an emoji"
                  >
                    <div className="emoji-categories">
                      {groups.map(([label], i) => (
                        <button
                          type="button"
                          key={label}
                          aria-pressed={category === i}
                          onClick={() => setCategory(i)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="emoji-grid">
                      {groups[category][1].split(" ").map((em) => (
                        <button
                          type="button"
                          disabled={busy}
                          key={em}
                          onClick={() => insert(em)}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {(limit || value.length > 1900) && (
                  <small>
                    {limit ? "Message too long · " : ""}
                    {value.length} / 2000
                  </small>
                )}
                {file && (
                  <div className="room-file file-preview">
                    <FileInfo file={file} />
                    {busy ? (
                      <LoaderCircle size={18} className="file-spin" />
                    ) : (
                      <button
                        type="button"
                        aria-label="Remove attachment"
                        onClick={() => {
                          setFile(null);
                          setError("");
                        }}
                      >
                        <X size={18} />
                      </button>
                    )}
                  </div>
                )}
                <input
                  hidden
                  type="file"
                  ref={chooser}
                  accept={acceptedDocuments}
                  aria-label="Choose document"
                  onChange={(e) => void chooseFile(e.currentTarget)}
                />
                <input
                  hidden
                  type="file"
                  ref={photoChooser}
                  accept={acceptedImages}
                  aria-label="Choose image"
                  onChange={(e) => void chooseFile(e.currentTarget)}
                />
                <input
                  hidden
                  type="file"
                  ref={audioChooser}
                  accept={acceptedAudio}
                  aria-label="Choose audio"
                  onChange={(e) => void chooseFile(e.currentTarget)}
                />
                <div className="room-field">
                  <button
                    type="button"
                    className="audio-attach"
                    disabled={busy}
                    aria-label="Attach audio"
                    title="Attach music or audio (up to 5 MB)"
                    onClick={() => {
                      setPicking(false);
                      audioChooser.current?.click();
                    }}
                  >
                    <Music size={20} />
                  </button>
                  <button
                    type="button"
                    className="photo-attach"
                    disabled={busy}
                    aria-label="Attach image"
                    title="Attach image (up to 5 MB)"
                    onClick={() => {
                      setPicking(false);
                      photoChooser.current?.click();
                    }}
                  >
                    <PhotoIcon size={20} />
                  </button>
                  <button
                    type="button"
                    className="file-attach"
                    disabled={busy}
                    aria-label="Attach document"
                    title="Attach document (up to 5 MB)"
                    onClick={() => {
                      setPicking(false);
                      chooser.current?.click();
                    }}
                  >
                    <Paperclip size={20} />
                  </button>
                  <button
                    type="button"
                    ref={toggle}
                    className="emoji-toggle"
                    aria-label="Emojis"
                    aria-expanded={picking}
                    onClick={() => setPicking(!picking)}
                  >
                    <Smile size={23} />
                  </button>
                  <textarea
                    ref={input}
                    rows={1}
                    placeholder={file ? "Add caption…" : "Message…"}
                    aria-label="Message"
                    maxLength={2000}
                    value={value}
                    readOnly={busy}
                    onChange={(e) => {
                      setLimit(false);
                      setValue(e.target.value);
                    }}
                    onFocus={() => setPicking(false)}
                    onKeyDown={(e) => {
                      if (
                        e.key === "Enter" &&
                        !e.shiftKey &&
                        !e.nativeEvent.isComposing
                      ) {
                        e.preventDefault();
                        void submit();
                      }
                    }}
                  />
                  <button
                    className="room-primary"
                    disabled={busy || (!value.trim() && !file)}
                    aria-label="Send"
                  >
                    <Send size={18} />
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="room-code">
                  {[0, 1, 2, 3].map((n) => (
                    <span
                      key={n}
                      className={n === value.length ? "current" : ""}
                      aria-hidden="true"
                    >
                      {n < value.length ? "●" : "·"}
                    </span>
                  ))}
                  <input
                    autoFocus
                    type="password"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={4}
                    pattern="[0-9]{4}"
                    aria-label="Passcode"
                    value={value}
                    readOnly={busy}
                    onChange={(e) =>
                      setValue(e.target.value.replace(/\D/g, ""))
                    }
                  />
                </div>
                <button
                  className="room-primary"
                  disabled={busy || value.length !== 4}
                  aria-label="Unlock"
                >
                  {busy ? "Unlocking…" : "Unlock room"}
                  <ArrowRight size={17} />
                </button>
              </>
            )}
          </form>
        )}
        {preview && (
          <footer>Local preview · Messages clear on server restart</footer>
        )}
      </section>
    </dialog>
  );
}

const groups = [
  [
    "Faces",
    "😊 😄 😂 🤣 🥹 😍 🥰 😘 😉 🫠 😎 🤓 😇 🥳 😴 🤔 😅 🙃 😭 😌 😮‍💨 🤭 🫡 🥺",
  ],
  [
    "Hearts",
    "❤️ 🧡 💛 💚 💙 💜 🩷 🤍 🖤 🤎 💖 💕 💞 💗 💘 💝 💓 💌 ❤️‍🔥 ❤️‍🩹 🫶 🤗 🌹 💐",
  ],
  [
    "Study",
    "📚 📖 ✍️ 📝 ✏️ 🧠 🎓 💻 💡 📌 📅 📊 ✅ 🎯 🏆 ⏳ ⏰ ☕ 🍵 🎧 🔥 💯 🚀 🥇",
  ],
  [
    "More",
    "👍 👎 👋 👏 🙌 🙏 🤝 💪 🤞 ✌️ 👌 🫂 🌙 ⭐ ✨ ☀️ 🌈 🌸 🌱 🦋 🐾 🎉 🍀 🌻",
  ],
];
