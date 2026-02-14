"use client";

import { useState, useCallback } from "react";
import {
  Trash2,
  RotateCcw,
  X as XIcon,
  Folder,
  File,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { formatBytes, formatDate } from "@/lib/format";

export interface TrashItem {
  id: string;
  originalPath: string;
  trashName: string;
  isDirectory: boolean;
  size: number;
  deletedBy: number;
  deletedByUsername: string;
  deletedAt: string;
  expiresAt: string;
}

interface TrashViewProps {
  items: TrashItem[];
  onRefresh: () => void;
}

function daysUntil(dateStr: string): number {
  const now = new Date();
  const target = new Date(dateStr);
  return Math.max(0, Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
}

export function TrashView({ items, onRefresh }: TrashViewProps) {
  const [restoring, setRestoring] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [showEmptyConfirm, setShowEmptyConfirm] = useState(false);
  const [emptying, setEmptying] = useState(false);

  const handleRestore = useCallback(
    async (id: string) => {
      setRestoring(id);
      try {
        const res = await fetch("/api/files/trash/restore", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
        });
        if (!res.ok) {
          const data = await res.json();
          toast.error(data.error || "Restore failed");
          return;
        }
        toast.success("Restored successfully");
        onRefresh();
      } catch {
        toast.error("Restore failed");
      } finally {
        setRestoring(null);
      }
    },
    [onRefresh]
  );

  const handlePermanentDelete = useCallback(
    async (id: string) => {
      setDeleting(id);
      try {
        const res = await fetch("/api/files/trash/delete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
        });
        if (!res.ok) {
          const data = await res.json();
          toast.error(data.error || "Delete failed");
          return;
        }
        toast.success("Permanently deleted");
        onRefresh();
      } catch {
        toast.error("Delete failed");
      } finally {
        setDeleting(null);
      }
    },
    [onRefresh]
  );

  const handleEmptyTrash = useCallback(async () => {
    setShowEmptyConfirm(false);
    setEmptying(true);
    try {
      const res = await fetch("/api/files/trash/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ empty: true }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Failed to empty trash");
        return;
      }
      toast.success("Trash emptied");
      onRefresh();
    } catch {
      toast.error("Failed to empty trash");
    } finally {
      setEmptying(false);
    }
  }, [onRefresh]);

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-border bg-card/50 py-20 text-muted-foreground">
        <Trash2 className="mb-3 h-12 w-12 opacity-30" />
        <p className="text-sm">Trash is empty</p>
      </div>
    );
  }

  return (
    <>
      <div className="mb-3 flex items-center justify-between">
        <span className="text-sm text-muted-foreground">
          {items.length} item{items.length !== 1 ? "s" : ""} in trash
        </span>
        <button
          onClick={() => setShowEmptyConfirm(true)}
          disabled={emptying}
          className="inline-flex items-center gap-1.5 rounded-md border border-red-500/30 px-2.5 py-1.5 text-xs font-medium text-red-500 transition-colors hover:bg-red-500/10 disabled:opacity-50"
        >
          {emptying ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Trash2 className="h-3.5 w-3.5" />
          )}
          Empty Trash
        </button>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card/50">
        <table className="w-full table-fixed text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="w-full py-2 pl-4 pr-4">Name</th>
              <th className="hidden w-48 whitespace-nowrap py-2 pr-4 md:table-cell">Original Location</th>
              <th className="hidden w-24 whitespace-nowrap py-2 pr-4 md:table-cell">Size</th>
              <th className="hidden w-32 whitespace-nowrap py-2 pr-4 md:table-cell">Deleted</th>
              <th className="hidden w-20 whitespace-nowrap py-2 pr-4 md:table-cell">Expires</th>
              <th className="w-24 py-2 pr-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr
                key={item.id}
                className="border-b border-border/50 transition-colors hover:bg-accent/30"
              >
                <td className="max-w-0 py-2.5 pl-4 pr-4">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0">
                      {item.isDirectory ? (
                        <Folder className="h-4 w-4 text-amber-500" />
                      ) : (
                        <File className="h-4 w-4 text-muted-foreground" />
                      )}
                    </span>
                    <span className="min-w-0 truncate text-foreground/80">
                      {item.originalPath.split("/").pop()}
                    </span>
                  </div>
                </td>
                <td className="hidden truncate whitespace-nowrap py-2.5 pr-4 text-muted-foreground md:table-cell">
                  {item.originalPath}
                </td>
                <td className="hidden whitespace-nowrap py-2.5 pr-4 text-muted-foreground md:table-cell">
                  {formatBytes(item.size)}
                </td>
                <td className="hidden whitespace-nowrap py-2.5 pr-4 text-muted-foreground md:table-cell">
                  {formatDate(item.deletedAt)}
                </td>
                <td className="hidden whitespace-nowrap py-2.5 pr-4 text-muted-foreground md:table-cell">
                  {daysUntil(item.expiresAt)}d
                </td>
                <td className="whitespace-nowrap py-2.5 pr-4 text-right">
                  <div className="inline-flex items-center gap-1">
                    <button
                      onClick={() => handleRestore(item.id)}
                      disabled={restoring === item.id}
                      title="Restore"
                      className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50"
                    >
                      {restoring === item.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      onClick={() => handlePermanentDelete(item.id)}
                      disabled={deleting === item.id}
                      title="Delete permanently"
                      className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-red-500 disabled:opacity-50"
                    >
                      {deleting === item.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <XIcon className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Empty Trash Confirmation */}
      {showEmptyConfirm && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-background/80 backdrop-blur-sm"
          onClick={() => setShowEmptyConfirm(false)}
        >
          <div
            className="w-full max-w-sm rounded-lg border border-border bg-card p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold text-foreground">Empty Trash</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Are you sure you want to permanently delete all{" "}
              <span className="font-medium text-foreground">{items.length} items</span> in trash?
              This action cannot be undone.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setShowEmptyConfirm(false)}
                className="rounded-md border border-border px-3 py-1.5 text-sm transition-colors hover:bg-accent"
              >
                Cancel
              </button>
              <button
                onClick={handleEmptyTrash}
                className="rounded-md bg-red-600 px-3 py-1.5 text-sm text-white transition-colors hover:bg-red-700"
              >
                Empty Trash
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
