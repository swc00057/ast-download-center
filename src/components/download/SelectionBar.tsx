"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Download,
  Trash2,
  Loader2,
  Archive,
  CheckSquare,
  Copy,
  Scissors,
} from "lucide-react";
import { toast } from "sonner";

interface SelectionBarProps {
  selectedPaths: Set<string>;
  onClearSelection: () => void;
  onRefresh: () => void;
  onCopy?: (paths: string[]) => void;
  onCut?: (paths: string[]) => void;
}

export function SelectionBar({
  selectedPaths,
  onClearSelection,
  onRefresh,
  onCopy,
  onCut,
}: SelectionBarProps) {
  const [downloading, setDownloading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const count = selectedPaths.size;

  const handleZipDownload = useCallback(async () => {
    if (count === 0) return;
    setDownloading(true);
    try {
      const res = await fetch("/api/files/download-zip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paths: Array.from(selectedPaths) }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Failed to create ZIP");
        return;
      }
      // Download the ZIP blob
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `download-${count}-files.zip`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("ZIP download started");
      onClearSelection();
    } catch {
      toast.error("Failed to download ZIP");
    } finally {
      setDownloading(false);
    }
  }, [selectedPaths, count, onClearSelection]);

  const handleBulkDelete = useCallback(async () => {
    setShowDeleteConfirm(false);
    setDeleting(true);
    try {
      const paths = Array.from(selectedPaths);
      // Delete each file sequentially
      for (const path of paths) {
        const res = await fetch("/api/files/delete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path }),
        });
        if (!res.ok) {
          const data = await res.json();
          toast.error(`Failed to delete: ${data.error || path}`);
          break;
        }
      }
      toast.success("Moved to trash");
      onClearSelection();
      onRefresh();
    } catch {
      toast.error("Failed to delete files");
    } finally {
      setDeleting(false);
    }
  }, [selectedPaths, onClearSelection, onRefresh]);

  return (
    <>
      <AnimatePresence>
        {count > 0 && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))] left-1/2 z-30 -translate-x-1/2 md:bottom-6"
          >
            <div className="flex items-center gap-3 rounded-full border border-border bg-background px-4 py-2.5 shadow-2xl">
              <div className="flex items-center gap-1.5">
                <CheckSquare className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium">
                  {count} selected
                </span>
              </div>

              <div className="h-4 w-px bg-border" />

              {onCopy && (
                <button
                  onClick={() => onCopy(Array.from(selectedPaths))}
                  title="Copy"
                  className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-accent"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </button>
              )}

              {onCut && (
                <button
                  onClick={() => onCut(Array.from(selectedPaths))}
                  title="Cut"
                  className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-accent"
                >
                  <Scissors className="h-3.5 w-3.5" />
                  Cut
                </button>
              )}

              <button
                onClick={handleZipDownload}
                disabled={downloading}
                title="Download as ZIP"
                className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-accent disabled:opacity-50"
              >
                {downloading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Archive className="h-3.5 w-3.5" />
                )}
                ZIP Download
              </button>

              <button
                onClick={() => setShowDeleteConfirm(true)}
                disabled={deleting}
                title="Delete selected"
                className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-red-500 transition-colors hover:bg-red-500/10 disabled:opacity-50"
              >
                {deleting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                Delete
              </button>

              <div className="h-4 w-px bg-border" />

              <button
                onClick={onClearSelection}
                title="Clear selection"
                className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation */}
      {showDeleteConfirm && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-background/80 backdrop-blur-sm"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div
            className="w-full max-w-sm rounded-lg border border-border bg-card p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold text-foreground">Delete {count} Items</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Move{" "}
              <span className="font-medium text-foreground">{count} selected items</span>{" "}
              to trash? Items are permanently deleted after 30 days.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="rounded-md border border-border px-3 py-1.5 text-sm transition-colors hover:bg-accent"
              >
                Cancel
              </button>
              <button
                onClick={handleBulkDelete}
                className="rounded-md bg-red-600 px-3 py-1.5 text-sm text-white transition-colors hover:bg-red-700"
              >
                Delete All
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
