import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  openGraph: { siteName: SITE_NAME, type: "website" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#09090b",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-zinc-950 text-zinc-100">
        <header className="border-b border-zinc-800">
          <nav className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 text-sm">
            <Link href="/" className="font-semibold text-zinc-100">
              <span className="text-emerald-400">&gt;_</span> {SITE_NAME}
            </Link>
            <div className="flex flex-wrap gap-x-4 gap-y-1 whitespace-nowrap text-zinc-400">
              <Link href="/terminal" className="hover:text-zinc-100">Terminal</Link>
              <Link href="/security" className="hover:text-zinc-100">Security</Link>
              <Link href="/self-hosted" className="hover:text-zinc-100">Self-hosted</Link>
              <Link href="/pricing" className="hover:text-zinc-100">Pricing</Link>
              <Link href="/web-ssh" className="hover:text-zinc-100">Web SSH</Link>
              <Link href="/online-ssh" className="hover:text-zinc-100">Online SSH</Link>
            </div>
          </nav>
        </header>
        <main className="flex flex-1 flex-col">{children}</main>
      </body>
    </html>
  );
}
