"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Download,
  Eye,
  EyeOff,
  Link,
  Globe,
  FolderOpen,
  Users,
  Pencil,
  Trash2,
  Copy,
  Scissors,
  ClipboardPaste,
} from "lucide-react";
import type { FileItem } from "@/types/files";

export type ContextMenuAction =
  | "download"
  | "preview"
  | "copy-internal-link"
  | "copy-external-link"
  | "open"
  | "guest-share"
  | "toggle-hidden"
  | "rename"
  | "delete"
  | "copy"
  | "cut"
  | "paste";

export interface ClipboardState {
  paths: string[];
  mode: "copy" | "cut";
}

interface ContextMenuProps {
  file: FileItem;
  position: { x: number; y: number };
  isAdmin: boolean;
  isGuest: boolean;
  canWrite: boolean;
  clipboard: ClipboardState | null;
  onClose: () => void;
  onAction: (action: ContextMenuAction, file: FileItem) => void;
}

interface MenuItem {
  action: ContextMenuAction;
  label: string;
  icon: React.ReactNode;
  danger?: boolean;
  dividerBefore?: boolean;
}

export function ContextMenu({
  file,
  position,
  isAdmin,
  isGuest,
  canWrite,
  clipboard,
  onClose,
  onAction,
}: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [adjustedPos, setAdjustedPos] = useState(position);

  // Adjust position to prevent overflow
  useEffect(() => {
    if (!menuRef.current) return;
    const menu = menuRef.current;
    const rect = menu.getBoundingClientRect();
    let { x, y } = position;

    if (x + rect.width > window.innerWidth - 8) {
      x = window.innerWidth - rect.width - 8;
    }
    if (x < 8) x = 8;

    if (y + rect.height > window.innerHeight - 8) {
      y = window.innerHeight - rect.height - 8;
    }
    if (y < 8) y = 8;

    if (x !== position.x || y !== position.y) {
      setAdjustedPos({ x, y });
    }
  }, [position]);

  // Close on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [onClose]);

  // Close on ESC
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  // Close on scroll
  useEffect(() => {
    const handleScroll = () => onClose();
    window.addEventListener("scroll", handleScroll, true);
    return () => window.removeEventListener("scroll", handleScroll, true);
  }, [onClose]);

  const handleAction = useCallback(
    (action: ContextMenuAction) => {
      onClose();
      onAction(action, file);
    },
    [file, onClose, onAction]
  );

  // Build menu items based on file type and user role
  const items: MenuItem[] = [];

  if (file.isDirectory) {
    items.push({
      action: "open",
      label: "Open",
      icon: <FolderOpen className="h-3.5 w-3.5" />,
    });
    if (canWrite) {
      items.push({
        action: "copy",
        label: "Copy",
        icon: <Copy className="h-3.5 w-3.5" />,
        dividerBefore: true,
      });
      items.push({
        action: "cut",
        label: "Cut",
        icon: <Scissors className="h-3.5 w-3.5" />,
      });
      if (clipboard) {
        items.push({
          action: "paste",
          label: `Paste (${clipboard.paths.length} item${clipboard.paths.length > 1 ? "s" : ""})`,
          icon: <ClipboardPaste className="h-3.5 w-3.5" />,
        });
      }
    }
    if (!isGuest) {
      items.push({
        action: "guest-share",
        label: "Guest Share Settings",
        icon: <Users className="h-3.5 w-3.5" />,
        dividerBefore: true,
      });
      items.push({
        action: "toggle-hidden",
        label: file.isHidden ? "Make Public" : "Make Private",
        icon: file.isHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />,
      });
    }
    if (canWrite) {
      items.push({
        action: "rename",
        label: "Rename",
        icon: <Pencil className="h-3.5 w-3.5" />,
        dividerBefore: true,
      });
      items.push({
        action: "delete",
        label: "Delete",
        icon: <Trash2 className="h-3.5 w-3.5" />,
        danger: true,
      });
    }
  } else {
    // File items
    items.push({
      action: "download",
      label: "Download",
      icon: <Download className="h-3.5 w-3.5" />,
    });
    items.push({
      action: "preview",
      label: "Preview",
      icon: <Eye className="h-3.5 w-3.5" />,
    });
    items.push({
      action: "copy-internal-link",
      label: "Copy Internal Link",
      icon: <Link className="h-3.5 w-3.5" />,
      dividerBefore: true,
    });
    items.push({
      action: "copy-external-link",
      label: "Copy External Link",
      icon: <Globe className="h-3.5 w-3.5" />,
    });
    if (canWrite) {
      items.push({
        action: "copy",
        label: "Copy",
        icon: <Copy className="h-3.5 w-3.5" />,
        dividerBefore: true,
      });
      items.push({
        action: "cut",
        label: "Cut",
        icon: <Scissors className="h-3.5 w-3.5" />,
      });
    }
    if (canWrite) {
      items.push({
        action: "rename",
        label: "Rename",
        icon: <Pencil className="h-3.5 w-3.5" />,
        dividerBefore: true,
      });
      items.push({
        action: "delete",
        label: "Delete",
        icon: <Trash2 className="h-3.5 w-3.5" />,
        danger: true,
      });
    }
  }

  return (
    <div
      ref={menuRef}
      className="fixed z-[400] min-w-[180px] rounded-lg border border-border bg-card py-1 shadow-xl"
      style={{ top: adjustedPos.y, left: adjustedPos.x }}
    >
      {items.map((item, i) => (
        <div key={item.action}>
          {item.dividerBefore && i > 0 && (
            <div className="my-1 border-t border-border" />
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleAction(item.action);
            }}
            className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs transition-colors ${
              item.danger
                ? "text-red-500 hover:bg-red-500/10"
                : "text-foreground/80 hover:bg-accent hover:text-foreground"
            }`}
          >
            {item.icon}
            {item.label}
          </button>
        </div>
      ))}
    </div>
  );
}
