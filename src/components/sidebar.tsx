"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Icon from "@/components/icon";

const LINKS = [
  { href: "/", label: "Proposals", icon: "file", active: (path: string) => path === "/" },
  { href: "/new", label: "New Proposal", icon: "plus", active: (path: string) => path === "/new" },
  { href: "/review", label: "Review", icon: "review", active: (path: string) => path.startsWith("/review") },
  { href: "/proposals", label: "What we understood", icon: "eye", active: (path: string) => path.startsWith("/proposals") },
] as const;

export default function Sidebar() {
  const pathname = usePathname();
  const [count, setCount] = useState(0);

  useEffect(() => {
    const load = () => fetch("/api/review/count").then((r) => r.json()).then((j) => setCount(j.count ?? 0)).catch(() => {});
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [pathname]);

  return (
    <aside className="bg-[#24170f] text-[#e9ddd2] md:sticky md:top-0 md:flex md:h-screen md:w-56 md:shrink-0 md:flex-col">
      <Link href="/" className="flex items-center gap-3 px-5 py-4 text-2xl font-bold text-white no-underline md:py-7">
        <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true">
          <path fill="#c58b5c" d="M4 28L14 4h7L11 28z" />
          <path fill="#a86a3d" d="M14 17l8-7h8L19 18l6 10h-8z" />
        </svg>
        Admin
      </Link>
      <nav className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col">
        {LINKS.map((link) => (
          <Link key={link.href} href={link.href} className="side-link" aria-current={link.active(pathname) ? "page" : undefined}>
            <Icon name={link.icon} />
            <span className="whitespace-nowrap">{link.label}</span>
            {link.href === "/review" && count > 0 && <span className="ml-auto rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">{count}</span>}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
