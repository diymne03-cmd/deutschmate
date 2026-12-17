"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "홈", icon: "🏠" },
  { href: "/today", label: "할 일", icon: "✅" },
  { href: "/plans", label: "플랜", icon: "📈" },
  { href: "/announcements", label: "공지", icon: "📢" },
  { href: "/group", label: "그룹", icon: "👥" },
  { href: "/settings", label: "설정", icon: "⚙️" },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav aria-label="주요 메뉴" className="fixed inset-x-0 bottom-0 z-10 border-t bg-background/95 backdrop-blur">
      <ul className="mx-auto grid max-w-lg grid-cols-6">
        {ITEMS.map((it) => {
          const active = it.href === "/" ? path === "/" : path.startsWith(it.href);
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-xs ${active ? "font-semibold text-foreground" : "text-muted-foreground"}`}
              >
                <span aria-hidden className="text-lg leading-none">{it.icon}</span>
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
