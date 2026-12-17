"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ClipboardList, LayoutDashboard, Receipt, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "פרויקטים", icon: LayoutDashboard },
  { href: "/expenses", label: "הוצאות", icon: Receipt },
  { href: "/recorded", label: "הוצאות שנרשמו", icon: ClipboardList },
  { href: "/employees", label: "עובדים", icon: Users },
  { href: "/calendar", label: "יומן", icon: CalendarDays },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/expenses") return pathname === "/expenses" || pathname.startsWith("/expenses/");
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-dvh bg-background md:flex md:overflow-x-hidden">
      <aside className="sticky top-0 z-40 hidden h-dvh w-64 shrink-0 flex-col border-e border-border bg-card md:flex">
        <div className="border-b border-border px-4 py-4">
          <p className="text-xs font-medium text-muted-foreground">מערכת ניהול</p>
          <p className="text-base font-bold text-foreground">מסגרייה</p>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-2">
          {NAV.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                )}
              >
                <Icon className="size-5 shrink-0" strokeWidth={active ? 2.2 : 1.8} />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-x-hidden md:mx-0 md:max-w-none md:min-w-0 md:flex-1">
        <main className="min-w-0 max-w-full flex-1 overflow-x-hidden pb-24 md:pb-0">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md border-t border-border bg-card/95 backdrop-blur-md md:hidden">
        <div className="flex items-stretch justify-around px-1 pb-[env(safe-area-inset-bottom)]">
          {NAV.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-1 flex-col items-center gap-1 px-0.5 py-2 text-[10px] font-medium leading-tight transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <Icon className={cn("size-6", active && "fill-primary/10")} strokeWidth={active ? 2.4 : 1.8} />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
  back,
  badge,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  back?: React.ReactNode;
  badge?: React.ReactNode;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/95 px-4 py-3 backdrop-blur-md md:px-6 md:py-4">
      <div className="flex items-center gap-3 md:mx-auto md:max-w-5xl">
        {back}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="min-w-0 truncate text-lg font-bold text-foreground md:text-xl">{title}</h1>
            {badge}
          </div>
          {subtitle ? <p className="truncate text-xs text-muted-foreground md:text-sm">{subtitle}</p> : null}
        </div>
        {action}
      </div>
    </header>
  );
}

export function PageBody({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("space-y-4 p-4 md:mx-auto md:max-w-5xl md:px-6 md:py-6", className)}>{children}</div>;
}
