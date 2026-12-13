import type { Metadata } from "next";
import Link from "next/link";
import WaitlistForm from "../WaitlistForm";
import TrackView from "./TrackView";

export const metadata: Metadata = {
  title: { absolute: "Pricing – Web SSH Client" },
  description:
    "Web SSH Client is free to use today with no account. Planned paid plans: Pro at $4.9/mo or $39/yr, and a self-hosted commercial license at $59/yr (personal use is free).",
  alternates: { canonical: "/pricing" },
};

// Left to right: Pro, self-hosted Commercial, Free. Pro is not built yet, so it
// says "coming soon" and offers the waitlist. Self-hosted Commercial is sold by
// email: it has no checkout, so its button opens a mail to the license address.
const plans: { name: string; source: "pricing-pro" | "pricing-personal" | "pricing-free"; price: string; period: string; note: string; status: string; features: string[]; footnote?: [string, string]; buy?: string }[] = [
  {
    name: "Pro",
    source: "pricing-pro",
    price: "$4.9",
    period: "/month",
    note: "or $39/year",
    status: "Coming soon",
    features: [
      "Everything in Free",
      "Saved servers, synced across your devices",
      "Keys stored encrypted on your account",
    ],
  },
  {
    name: "Self-hosted Commercial",
    source: "pricing-personal",
    price: "$59",
    period: "/year",
    note: "One license for commercial or team use on your own server",
    status: "Available now",
    features: ["The whole service on your own VPS", "Keys and logs never leave your server", "One Docker container"],
    footnote: ["/self-hosted#licensing", "Personal use is free"],
    buy: "mailto:miaiuy549@gmail.com?subject=Web%20SSH%20Client%20commercial%20license",
  },
  {
    name: "Free",
    source: "pricing-free",
    price: "$0",
    period: "",
    note: "No account needed",
    status: "Available now",
    features: [
      "Browser SSH terminal, password or private key",
      "2 sessions at once",
      "Sessions up to 60 minutes, 10-minute idle timeout",
      "40 connections per day",
    ],
  },
];

export default function PricingPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-12">
      <TrackView />
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Simple Pricing</h1>
      <p className="mt-4 max-w-2xl text-zinc-300">
        The web SSH terminal is free to use today, with no account. The self-hosted commercial license is on sale now
        by email. Pro is not on sale yet; its price is what we plan to charge when it launches.
      </p>

      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {plans.map((p) => {
          const available = p.status === "Available now";
          return (
            <section key={p.name} className="flex flex-col rounded-lg border border-zinc-800 p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">{p.name}</h2>
                <span
                  className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${available ? "bg-emerald-900 text-emerald-200" : "bg-zinc-800 text-zinc-400"}`}
                >
                  {p.status}
                </span>
              </div>
              <p className="mt-4">
                <span className="text-3xl font-bold">{p.price}</span>
                <span className="text-zinc-400">{p.period}</span>
              </p>
              <p className="text-sm text-zinc-500">{p.note}</p>
              <ul className="mt-5 flex-1 space-y-2 text-sm text-zinc-300">
                {p.features.map((f) => (
                  <li key={f}>– {f}</li>
                ))}
              </ul>
              <div className="mt-6 space-y-2">
                {p.buy && (
                  <a
                    href={p.buy}
                    className="block rounded-md bg-emerald-600 py-2.5 text-center font-medium text-white hover:bg-emerald-500"
                  >
                    Buy by email
                  </a>
                )}
                {available && !p.buy && (
                  <Link
                    href="/terminal"
                    className="block rounded-md bg-emerald-600 py-2.5 text-center font-medium text-white hover:bg-emerald-500"
                  >
                    Open Terminal
                  </Link>
                )}
                {!p.buy && <WaitlistForm source={p.source} collapsed />}
                {p.footnote && (
                  <Link href={p.footnote[0]} className="block text-center text-xs text-zinc-500 underline hover:text-zinc-300">
                    {p.footnote[1]}
                  </Link>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <section className="prose-page mt-12 max-w-3xl">
        <h2>Free plan limits</h2>
        <p>
          The free plan has the same limits for everyone and needs no sign-up: at most 2 sessions at once from one IP
          address, each session ends after 60 minutes or after 10 minutes without input, and each IP address can open
          40 connections per day. Servers on private and local networks cannot be reached.
        </p>
        <p>
          Your password and key are used only by the SSH client in your browser tab. See{" "}
          <Link href="/security" className="underline">security</Link>.
        </p>
      </section>
    </div>
  );
}
