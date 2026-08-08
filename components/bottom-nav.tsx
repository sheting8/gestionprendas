"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, Shirt, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/voluntarios", label: "Voluntarios", icon: Users },
  { href: "/stock", label: "Stock", icon: Shirt },
  { href: "/actas", label: "Actas", icon: FileText },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 mx-auto flex h-16 w-full max-w-md border-t border-border bg-background">
      {items.map(({ href, label, icon: Icon }) => {
        const active = pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex flex-1 flex-col items-center justify-center gap-1 text-xs",
              active ? "text-primary" : "text-muted-foreground",
            )}
          >
            <Icon className="size-5" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
