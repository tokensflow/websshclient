"use client";

import { useState } from "react";
import { SELF_HOSTED } from "@/lib/site";

type Source = "home" | "terminal" | "pricing-pro" | "pricing-personal" | "pricing-free";

/**
 * Email waitlist entry. With `collapsed`, it starts as a "Join the waitlist"
 * button that opens the form. The label and button are server-rendered.
 */
export default function WaitlistForm({
  source,
  label,
  collapsed = false,
  id,
}: {
  source: Source;
  label?: string;
  collapsed?: boolean;
  id?: string;
}) {
  const [open, setOpen] = useState(!collapsed);
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  if (SELF_HOSTED) return null;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "");
    setState("sending");
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, source }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Something went wrong. Try again.");
      setState("done");
      setMessage(
        data.added
          ? "You're on the waitlist. We'll email you when accounts open."
          : "You're already on the waitlist. We'll email you when accounts open.",
      );
    } catch (err) {
      setState("error");
      setMessage(err instanceof Error ? err.message : "Something went wrong. Try again.");
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full rounded-md border border-zinc-700 py-2.5 text-center text-sm text-zinc-200 hover:bg-zinc-900"
      >
        Join the waitlist
      </button>
    );
  }

  if (state === "done") {
    return (
      <p id={id} role="status" className="rounded-md border border-emerald-800 bg-emerald-950 px-3 py-2 text-sm text-emerald-200">
        {message}
      </p>
    );
  }

  return (
    <form id={id} onSubmit={onSubmit} className="w-full">
      {label && <label htmlFor={`waitlist-${source}`} className="mb-2 block text-sm text-zinc-400">{label}</label>}
      <div className="flex gap-2">
        <input
          id={`waitlist-${source}`}
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          aria-label="Email address"
          className="min-w-0 flex-1 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-base text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none sm:text-sm"
        />
        <button
          type="submit"
          disabled={state === "sending"}
          className="shrink-0 rounded-md bg-zinc-100 px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-white disabled:opacity-60"
        >
          {state === "sending" ? "Joining…" : "Join the waitlist"}
        </button>
      </div>
      {state === "error" && <p role="alert" className="mt-2 text-sm text-red-300">{message}</p>}
    </form>
  );
}
