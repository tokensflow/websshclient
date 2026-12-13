import Link from "next/link";

// The guide and platform pages, linked from each of them and from /.
export const guides: [string, string][] = [
  ["/web-ssh", "How web SSH works"],
  ["/online-ssh", "Online SSH in an emergency"],
  ["/vps-management", "Managing several VPSes"],
];

export const platforms: [string, string][] = [
  ["/free-ssh-client-for-windows", "Windows"],
  ["/free-ssh-client-for-mac", "Mac"],
  ["/free-ssh-client-for-linux", "Linux"],
  ["/free-ssh-client-for-ipad", "iPad"],
  ["/free-ssh-client-for-iphone", "iPhone"],
  ["/free-ssh-client-for-android", "Android"],
];

/** Footer block on the guide and platform pages: the terminal, home, and the other pages. */
export default function GuideLinks({ current }: { current: string }) {
  const link = (href: string, label: string) =>
    href === current ? null : (
      <li key={href}>
        <Link href={href} className="hover:text-zinc-100 hover:underline">{label}</Link>
      </li>
    );
  return (
    <nav aria-label="Related pages" className="mt-14 border-t border-zinc-800 pt-6 text-sm text-zinc-400">
      <p>
        <Link href="/terminal" className="font-medium text-emerald-400 underline">Open the SSH terminal</Link>
        <span className="mx-2 text-zinc-600">·</span>
        <Link href="/" className="hover:text-zinc-100 hover:underline">Web SSH Client home</Link>
      </p>
      <ul className="mt-4 mb-0! flex list-none! flex-wrap gap-x-5 gap-y-2 pl-0!">{guides.map(([h, l]) => link(h, l))}</ul>
      <p className="mt-4 text-zinc-500">Free SSH client for:</p>
      <ul className="mt-1 mb-0! flex list-none! flex-wrap gap-x-5 gap-y-2 pl-0!">{platforms.map(([h, l]) => link(h, l))}</ul>
    </nav>
  );
}
