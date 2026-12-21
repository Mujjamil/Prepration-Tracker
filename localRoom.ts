import {
  matchesImage,
  matchesAudio,
  validDocument,
  type RoomDocument,
} from "./src/documents";
import type { Plugin } from "vite";

// Loopback-only preview. No accounts or durable storage in the Vite demo.
export function localRoom(): Plugin {
  const history: { id: number; author: string; sent: string; body: string }[] =
    [];
  const files = new Map<number, RoomDocument & { content: string }>();
  let used = 0,
    autoDelete = false,
    clearVersion = 0;
  const sentAt = new Map<number, number>();
  function clearHistory(all = false) {
    if (!all && !autoDelete) return;
    const cutoff = all ? Infinity : Date.now() - 86400000;
    let removed = false;
    for (const [id, sent] of sentAt) {
      if (sent > cutoff) continue;
      used -= files.get(id)?.size ?? 0;
      files.delete(id);
      sentAt.delete(id);
      removed = true;
    }
    while (history.length && Date.parse(history[0].sent) <= cutoff) {
      history.shift();
      removed = true;
    }
    if (removed || all) clearVersion++;
  }
  const sessions = new Map<string, { token: string; until: number }>();
  let failures = 0,
    retry = 0,
    sequence = 0;
  async function run({
    action,
    client,
    pin,
    token,
    message,
    through_id,
    filename,
    content,
    document_id,
  }: Record<string, string>) {
    if (typeof client !== "string" || client.length !== 36)
      return { status: "denied" };
    clearHistory();
    if (action === "unread")
      return {
        unread: history.some(
          (m) => m.author !== client && m.id > Number(through_id),
        ),
      };
    if (action === "unlock") {
      if (Date.now() < retry) return { status: "wait" };
      const hash = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(pin),
      );
      const hex = Array.from(new Uint8Array(hash), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
      if (
        hex !==
        "b1ab1e892617f210425f658cf1d361b5489028c8771b56d845fe1c62c1fbc8b0"
      ) {
        if (++failures >= 5) {
          retry = Date.now() + 300000;
          failures = 0;
        }
        return { status: "denied" };
      }
      failures = 0;
      for (const [id, s] of sessions)
        if (s.until <= Date.now()) sessions.delete(id);
      if (sessions.size >= 2 && !sessions.has(client))
        return { status: "full" };
      const session = {
        token: crypto.randomUUID(),
        until: Date.now() + 3600000,
      };
      sessions.set(client, session);
      return { token: session.token };
    }
    const session = sessions.get(client);
    if (!session || token !== session.token || session.until <= Date.now())
      return { status: "locked" };
    if (action === "clear_now") clearHistory(true);
    if (action === "expire_24h" || action === "keep") {
      autoDelete = action === "expire_24h";
      clearHistory();
    }
    if (action === "documents")
      return {
        documents: [...files.values()]
          .reverse()
          .filter((f) => f.id > Number(document_id || 0))
          .map(({ id, name, size }) => ({ id, name, size })),
      };
    if (action === "download")
      return { content: files.get(Number(document_id))?.content };
    if (action === "upload") {
      if (
        typeof content !== "string" ||
        typeof filename !== "string" ||
        typeof message !== "string" ||
        message.length > 2000
      )
        return { status: "invalid" };
      const bytes = atob(content);
      const size = bytes.length;
      if (
        !validDocument(filename, size) ||
        !matchesImage(filename, bytes) ||
        !matchesAudio(filename, bytes)
      )
        return { status: "invalid" };
      if (used + size > 104857600 || files.size >= 1000)
        return { status: "full" };
      used += size;
      const id = ++sequence;
      sentAt.set(id, Date.now());
      files.set(id, { id, name: filename, size, content });
      history.push({
        id,
        author: client,
        sent: new Date().toISOString(),
        body: message.trim() || filename,
      });
      if (history.length > 100) history.shift();
      return { id };
    }
    if (action === "lock") {
      sessions.delete(client);
      return {};
    }
    if (
      action === "send" &&
      typeof message === "string" &&
      message.trim() &&
      message.length <= 2000
    ) {
      history.push({
        id: ++sequence,
        author: client,
        sent: new Date().toISOString(),
        body: message.trim(),
      });
      if (history.length > 100) history.shift();
    }
    return {
      autoDelete,
      clearVersion,
      messages: history.map(({ author, ...m }) => ({
        ...m,
        mine: author === client,
      })),
    };
  }
  return {
    name: "loopback-room",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/__local_room", async (incoming, res) => {
        const req = incoming as typeof incoming &
          AsyncIterable<string> & {
            socket: { remoteAddress?: string };
            method?: string;
            headers: Record<string, string | undefined>;
            setEncoding(encoding: string): void;
          };
        const peer = req.socket.remoteAddress;
        if (
          !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(peer ?? "") ||
          req.method !== "POST" ||
          req.headers.origin !== "http://" + req.headers.host ||
          req.headers["content-type"] !== "application/json"
        ) {
          res.writeHead(403).end();
          return;
        }
        try {
          let body = "";
          req.setEncoding("utf8");
          for await (const chunk of req) {
            body += chunk;
            if (body.length > 7020000) throw Error();
          }
          const data = await run(JSON.parse(body));
          res
            .writeHead(200, {
              "Content-Type": "application/json",
              "Cache-Control": "no-store",
            })
            .end(JSON.stringify(data));
        } catch {
          res.writeHead(400).end();
        }
      });
    },
  };
}
