import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  LockKeyhole,
  Send,
  X,
  Smile,
  MoonStar,
  ArrowRight,
} from "lucide-react";
import { cloud } from "./storage";
import "./room.css";

type Message = { id: number; mine: boolean; body: string; sent: string };
type Result = {
  status?: string;
  token?: string;
  messages?: Message[];
  unread?: boolean;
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
  const { data, error } = await cloud!.rpc("prep_room", { action, ...args });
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
        setMessages(result.messages);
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
  }, [unlocked, busy]);

  useEffect(() => {
    const el = log.current;
    if (!el || !latest) return;
    el.scrollTop = el.scrollHeight;
    seen.current = latest;
    void request("sync", { token: ticket.current, through_id: latest }).catch(
      () => {},
    );
  }, [latest]);

  async function submit() {
    if (busy || !value.trim() || !signedIn) return;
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
      } else {
        const result = await request("send", {
          token: ticket.current,
          message: value.trim(),
          through_id: seen.current,
        });
        if (!result.messages) return close();
        setMessages(result.messages);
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
        if (picking) {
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
                {preview ? "Local preview" : "Private room"}
              </span>
            </div>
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
        {messages && (
          <div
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
                      {m.body}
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
        {signedIn && (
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
                <div className="room-field">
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
                    placeholder="Write a message…"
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
                    disabled={busy || !value.trim()}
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
