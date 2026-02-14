"use client";

import { ChevronRight, Home } from "lucide-react";

interface BreadcrumbProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function Breadcrumb({ currentPath, onNavigate }: BreadcrumbProps) {
  const segments = currentPath.split("/").filter(Boolean);

  return (
    <nav className="flex min-w-0 items-center gap-1 overflow-x-auto px-4 py-2 text-sm text-muted-foreground md:px-0">
      <button
        onClick={() => onNavigate("")}
        className="flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 hover:bg-accent hover:text-foreground"
      >
        <Home className="h-3.5 w-3.5" />
        <span>Home</span>
      </button>
      {segments.map((segment, i) => {
        const path = "/" + segments.slice(0, i + 1).join("/");
        const isLast = i === segments.length - 1;
        return (
          <span key={path} className="flex shrink-0 items-center gap-1">
            <ChevronRight className="h-3.5 w-3.5 shrink-0" />
            {isLast ? (
              <span className="max-w-[150px] truncate rounded px-1.5 py-0.5 font-medium text-foreground">
                {segment}
              </span>
            ) : (
              <button
                onClick={() => onNavigate(path)}
                className="max-w-[120px] truncate rounded px-1.5 py-0.5 hover:bg-accent hover:text-foreground"
              >
                {segment}
              </button>
            )}
          </span>
        );
      })}
    </nav>
  );
}
