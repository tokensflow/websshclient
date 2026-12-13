import type { Metadata } from "next";
import Link from "next/link";
import WaitlistForm from "./WaitlistForm";
import { guides } from "./GuideLinks";

export const metadata: Metadata = {
  title: { absolute: "Web SSH Client – Connect to Any Server From Your Browser" },
  description:
    "Open a web-based SSH terminal and connect to your VPS in seconds — no client to install, no keys to copy. Free to start, works on any device.",
  alternates: { canonical: "/" },
};

const benefits = [
  [
    "No install",
    "Open the page and connect. Nothing to download on a borrowed laptop, a work machine, a Chromebook, or your phone.",
  ],
  [
    "Your keys stay on your device",
    "SSH encryption runs inside your browser tab. Your password and private key are used only there and are never sent to our server. This version stores nothing at all.",
  ],
  [
    "Self-hostable",
    "The whole service, site and relay, is one Node.js process that runs on any VPS, so you can keep even connection metadata on your own machine.",
    "/self-hosted",
  ],
];

// One line per platform page, each naming what is different there.
const devices: [string, string, string][] = [
  ["/free-ssh-client-for-windows", "Windows", "convert PuTTY .ppk keys to OpenSSH, and paste with Ctrl+Shift+V"],
  ["/free-ssh-client-for-mac", "Mac", "find keys in the hidden ~/.ssh folder, and use Esc for Meta since Option types symbols"],
  ["/free-ssh-client-for-linux", "Linux", "reach your server over HTTPS when a network blocks outgoing port 22"],
  ["/free-ssh-client-for-ipad", "iPad", "load your key from the Files app, and press Ctrl+[ when the keyboard has no Esc"],
  ["/free-ssh-client-for-iphone", "iPhone", "quick fixes from Safari without Ctrl or Esc keys"],
  ["/free-ssh-client-for-android", "Android", "switch to a keyboard with Ctrl, Esc, and arrow keys"],
];

// The FAQPage structured data below uses these exact strings, so the visible
// answers and the JSON-LD never drift apart. A third item links a phrase.
const faqs: [string, string, string?][] = [
  [
    "What is a web SSH client?",
    "A web SSH client is an SSH terminal that runs in a web page. You enter your server's address and login and get a shell, just like the ssh command in a desktop terminal.",
  ],
  [
    "Is online SSH safe?",
    "It depends on where the SSH protocol runs. Here it runs in your browser, so encryption starts on your device and our relay cannot read your password, key, commands, or output.",
  ],
  [
    "Which servers can I connect to?",
    "Any server reachable over the public internet with SSH enabled: a VPS from DigitalOcean, Hetzner, Linode, Vultr, or AWS Lightsail, or your own machine with a public IP. Private and local network addresses are blocked.",
  ],
  [
    "Do I need an account?",
    "No. Enter a host, port, username, and a password or private key, then connect. Want to save servers and sync them across devices? Join the waitlist and we'll email you when free accounts open.",
    "#waitlist",
  ],
  [
    "Does the SSH terminal work with vim, htop, and tmux?",
    "Yes. The terminal is xterm.js with full color and resizing, so full-screen programs work as they do in a desktop terminal.",
  ],
];

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map(([q, a]) => ({
    "@type": "Question",
    name: q,
    acceptedAnswer: { "@type": "Answer", text: a },
  })),
};

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <section className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Web SSH Client in Your Browser</h1>
        <p className="mt-5 text-lg text-zinc-300">
          Web SSH Client lets you open a real SSH terminal in any browser and connect to your VPS in seconds. There is
          nothing to install and no account to create. The SSH connection is encrypted inside your browser tab, so your
          password and private key stay on your device. It works on Windows, Mac, Linux, iPad, iPhone, and Android.
        </p>
        <div className="mt-7">
          <Link
            href="/terminal"
            className="inline-block rounded-md bg-emerald-600 px-6 py-3 font-medium text-white hover:bg-emerald-500"
          >
            Open Terminal
          </Link>
          <p className="mt-2 text-sm text-zinc-500">No login needed.</p>
        </div>
        <div id="waitlist" className="mt-8 max-w-md scroll-mt-6">
          <WaitlistForm source="home" label="Get an email when free accounts for saving servers open." />
        </div>
      </section>

      <section className="mt-16">
        <h2 className="text-2xl font-semibold">Why use a web SSH client</h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-3">
          {benefits.map(([title, body, href]) => (
            <div key={title} className="rounded-lg border border-zinc-800 p-5">
              <h3 className="font-semibold">
                {href ? <Link href={href} className="hover:text-emerald-400 hover:underline">{title}</Link> : title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-zinc-400">{body}</p>
              {href && (
                <Link href={href} className="mt-2 inline-block text-sm text-emerald-400 underline">
                  docker run on your own VPS
                </Link>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="mt-16 max-w-3xl">
        <h2 className="text-2xl font-semibold">How to SSH from your browser in 3 steps</h2>
        <ol className="mt-4 list-decimal space-y-2 pl-6 text-zinc-300">
          <li>
            Open the <Link href="/terminal" className="underline">SSH terminal</Link>.
          </li>
          <li>Enter your server&apos;s host or IP, the SSH port (usually 22), your username, and a password or private key.</li>
          <li>Press Connect, check the host key fingerprint the first time, and you are at your shell prompt.</li>
        </ol>
      </section>

      <section className="mt-16 max-w-3xl">
        <h2 className="text-2xl font-semibold">SSH from any device</h2>
        <ul className="mt-4 space-y-2 text-zinc-300">
          {devices.map(([href, label, note]) => (
            <li key={href}>
              <Link href={href} className="font-medium text-emerald-400 underline">{label}</Link>: {note}.
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-16 max-w-3xl">
        <h2 className="text-2xl font-semibold">Privacy</h2>
        <p className="mt-4 text-zinc-300">
          The SSH protocol runs in your browser. Our relay only forwards encrypted bytes between your browser and your
          server, logs connection metadata only, and never sees your password, key, commands, or output.{" "}
          <Link href="/security" className="text-emerald-400 underline">Read how credentials are handled</Link>.
        </p>
      </section>

      <section className="mt-16 max-w-3xl">
        <h2 className="text-2xl font-semibold">FAQ</h2>
        <dl className="mt-4 space-y-6">
          {faqs.map(([q, a, link]) => (
            <div key={q}>
              <dt className="font-medium">{q}</dt>
              <dd className="mt-1 text-zinc-400">
                {link ? (
                  <>
                    {a.slice(0, a.indexOf("Join the waitlist"))}
                    <a href={link} className="text-emerald-400 underline">Join the waitlist</a>
                    {a.slice(a.indexOf("Join the waitlist") + "Join the waitlist".length)}
                  </>
                ) : (
                  a
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <nav aria-label="More" className="mt-16 border-t border-zinc-800 pt-6 text-sm text-zinc-400">
        <ul className="flex flex-wrap gap-x-5 gap-y-2">
          <li><Link href="/pricing" className="hover:text-zinc-100">Pricing</Link></li>
          <li><Link href="/self-hosted" className="hover:text-zinc-100">Self-hosted</Link></li>
          {guides.map(([href, label]) => (
            <li key={href}><Link href={href} className="hover:text-zinc-100">{label}</Link></li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
