"use client";

import { useEffect, useRef, useState } from "react";
import type { Terminal } from "@xterm/xterm";
import type { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { connect, loadSshClient, type Session } from "@/lib/ssh-client";
import { track } from "@/lib/track";

type Phase = "form" | "connecting" | "connected" | "closed";

const KNOWN_HOSTS = "webssh.knownHosts";

/** Trust on first use: remember each server's host key fingerprint in this browser. */
function checkHostKey(target: string, fingerprint: string, type: string) {
  const known: Record<string, string> = JSON.parse(localStorage.getItem(KNOWN_HOSTS) ?? "{}");
  if (known[target] === fingerprint) return true;
  const msg = known[target]
    ? `WARNING: the host key for ${target} has CHANGED.\n\nOld: ${known[target]}\nNew: ${fingerprint} (${type})\n\nThis can mean someone is intercepting the connection. Connect anyway?`
    : `First connection to ${target}.\n\nHost key fingerprint (${type}):\n${fingerprint}\n\nCheck it matches your server, then press OK to continue.`;
  if (!window.confirm(msg)) return false;
  known[target] = fingerprint;
  localStorage.setItem(KNOWN_HOSTS, JSON.stringify(known));
  return true;
}

const input =
  "w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-base text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none";

export default function TerminalClient() {
  const [phase, setPhase] = useState<Phase>("form");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [auth, setAuth] = useState<"password" | "key">("password");
  const termEl = useRef<HTMLDivElement>(null);
  const term = useRef<Terminal | null>(null);
  const fit = useRef<FitAddon | null>(null);
  const session = useRef<Session | null>(null);

  // Start downloading the SSH client while the user fills in the form.
  useEffect(() => {
    loadSshClient().catch(() => {});
    return () => session.current?.close();
  }, []);

  useEffect(() => {
    const onResize = () => fit.current?.fit();
    window.addEventListener("resize", onResize);
    window.visualViewport?.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.visualViewport?.removeEventListener("resize", onResize);
    };
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const host = String(f.get("host") ?? "").trim();
    const port = Number(f.get("port") || 22);
    const user = String(f.get("user") ?? "").trim();
    const password = auth === "password" ? String(f.get("password") ?? "") : "";
    let privateKey = auth === "key" ? String(f.get("key") ?? "") : "";
    const keyFile = f.get("keyfile");
    if (auth === "key" && !privateKey && keyFile instanceof File && keyFile.size > 0) privateKey = await keyFile.text();
    const passphrase = auth === "key" ? String(f.get("passphrase") ?? "") : "";

    setError("");
    setPhase("connecting");

    const [{ Terminal }, { FitAddon }] = await Promise.all([import("@xterm/xterm"), import("@xterm/addon-fit")]);
    term.current?.dispose();
    const t = new Terminal({
      cursorBlink: true,
      fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
      fontSize: window.innerWidth < 640 ? 12 : 14,
      theme: { background: "#09090b" },
    });
    const fa = new FitAddon();
    t.loadAddon(fa);
    t.open(termEl.current!);
    fa.fit();
    term.current = t;
    fit.current = fa;

    const target = `${host}:${port}`;
    try {
      const s = await connect({
        host,
        port,
        user,
        password,
        privateKey,
        passphrase,
        cols: t.cols,
        rows: t.rows,
        onData: (d) => t.write(d),
        onStatus: setStatus,
        onReady: () => {
          setPhase("connected");
          setStatus(`Connected to ${user}@${target}`);
          track("terminal_connected");
          t.focus();
        },
        onClose: (err) => {
          setPhase("closed");
          setStatus("Disconnected.");
          if (err) {
            setError(err);
            t.write(`\r\n\x1b[31m${err}\x1b[0m\r\n`);
          } else {
            t.write("\r\n\x1b[90mConnection closed.\x1b[0m\r\n");
          }
        },
        onHostKey: (fp, type) => checkHostKey(target, fp, type),
      });
      session.current = s;
      t.onData((d) => s.write(d));
      t.onResize(({ cols, rows }) => s.resize(cols, rows));
    } catch (err) {
      setPhase("closed");
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  const showTerm = phase !== "form";

  return (
    // Fills the screen below the site header and the H1 line, so the
    // explanatory text sits below the fold.
    <section aria-label="SSH terminal" className="flex h-[calc(100svh-8rem)] min-h-[26rem] md:h-[calc(100svh-5.5rem)] flex-col border-b border-zinc-800 bg-[#09090b]">
      {!showTerm ? null : (
        <div className="flex items-center justify-between gap-2 border-b border-zinc-800 px-3 py-2 text-sm text-zinc-400">
          <span className="truncate" role="status">{status}</span>
          {phase === "connected" || phase === "connecting" ? (
            <button className="rounded border border-zinc-700 px-3 py-1 text-zinc-200 hover:bg-zinc-800" onClick={() => session.current?.close()}>
              Disconnect
            </button>
          ) : (
            <button className="rounded bg-emerald-600 px-3 py-1 text-white hover:bg-emerald-500" onClick={() => { setPhase("form"); setError(""); }}>
              New connection
            </button>
          )}
        </div>
      )}
      <div ref={termEl} className={showTerm ? "min-h-0 flex-1 p-1" : "hidden"} />

      {phase === "form" && (
        <div className="flex-1 overflow-y-auto">
        <form onSubmit={onSubmit} className="mx-auto w-full max-w-md space-y-4 p-4" autoComplete="off">
          {error && <p className="rounded-md border border-red-800 bg-red-950 p-3 text-sm text-red-200">{error}</p>}
          <div className="grid grid-cols-[1fr_6rem] gap-3">
            <label className="block text-sm text-zinc-300">
              Host
              <input name="host" required placeholder="203.0.113.10 or vps.example.com" className={input} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
            </label>
            <label className="block text-sm text-zinc-300">
              Port
              <input name="port" type="number" inputMode="numeric" min={1} max={65535} defaultValue={22} className={input} />
            </label>
          </div>
          <label className="block text-sm text-zinc-300">
            Username
            <input name="user" required placeholder="root" className={input} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          </label>
          <div className="flex gap-2 text-sm" role="tablist">
            {(["password", "key"] as const).map((a) => (
              <button key={a} type="button" role="tab" aria-selected={auth === a} onClick={() => setAuth(a)}
                className={`rounded-md px-3 py-1.5 ${auth === a ? "bg-zinc-100 text-zinc-900" : "border border-zinc-700 text-zinc-300"}`}>
                {a === "password" ? "Password" : "Private key"}
              </button>
            ))}
          </div>
          {auth === "password" ? (
            <label className="block text-sm text-zinc-300">
              Password
              <input name="password" type="password" required className={input} autoComplete="off" />
            </label>
          ) : (
            <>
              <label className="block text-sm text-zinc-300">
                Private key (paste, or choose a file below)
                <textarea name="key" rows={4} placeholder="-----BEGIN OPENSSH PRIVATE KEY-----" className={`${input} font-mono text-xs`} spellCheck={false} />
              </label>
              <input name="keyfile" type="file" className="block w-full text-sm text-zinc-400 file:mr-3 file:rounded file:border-0 file:bg-zinc-800 file:px-3 file:py-1.5 file:text-zinc-200" />
              <label className="block text-sm text-zinc-300">
                Passphrase (if the key has one)
                <input name="passphrase" type="password" className={input} autoComplete="off" />
              </label>
            </>
          )}
          <button type="submit" className="w-full rounded-md bg-emerald-600 py-2.5 font-medium text-white hover:bg-emerald-500">
            Connect
          </button>
          <p className="text-xs text-zinc-500">
            SSH runs in this browser tab. Your password and key never leave your device.{" "}
            <a href="/security" className="underline">How it works</a>
          </p>
        </form>
        </div>
      )}
    </section>
  );
}
