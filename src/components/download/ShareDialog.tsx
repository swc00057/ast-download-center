"use client";

import { useState, useCallback } from "react";
import { X, Link2, Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { copyToClipboard } from "@/lib/clipboard";
import type { FileItem } from "@/types/files";

interface ShareDialogProps {
  file: FileItem | null;
  onClose: () => void;
}

export function ShareDialog({ file, onClose }: ShareDialogProps) {
  const [expiresInDays, setExpiresInDays] = useState<string>("");
  const [maxDownloads, setMaxDownloads] = useState<string>("");
  const [generatedUrl, setGeneratedUrl] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const handleCreate = useCallback(async () => {
    if (!file) return;
    setLoading(true);
    try {
      const res = await fetch("/api/share/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: file.path,
          expiresInDays: expiresInDays ? Number(expiresInDays) : undefined,
          maxDownloads: maxDownloads ? Number(maxDownloads) : undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Failed to create share link");
        return;
      }
      const data = await res.json();
      setGeneratedUrl(data.url);
      await copyToClipboard(data.url);
      toast.success("Share link copied to clipboard");
    } catch {
      toast.error("Failed to create share link");
    } finally {
      setLoading(false);
    }
  }, [file, expiresInDays, maxDownloads]);

  const handleCopyUrl = useCallback(async () => {
    if (!generatedUrl) return;
    await copyToClipboard(generatedUrl);
    toast.success("Link copied");
  }, [generatedUrl]);

  if (!file) return null;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-background/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-xl border border-border bg-background p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link2 className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold">Share Link</h2>
          </div>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mb-4 truncate text-sm text-muted-foreground">
          {file.name}
        </p>

        <div className="flex flex-col gap-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium">
              Expires after
            </label>
            <select
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary"
            >
              <option value="">No expiration</option>
              <option value="1">1 day</option>
              <option value="7">7 days</option>
              <option value="30">30 days</option>
              <option value="90">90 days</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">
              Max downloads
            </label>
            <input
              type="number"
              min="1"
              value={maxDownloads}
              onChange={(e) => setMaxDownloads(e.target.value)}
              placeholder="Unlimited"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary"
            />
          </div>

          {generatedUrl && (
            <div className="flex items-center gap-2 rounded-md border border-border bg-accent/30 px-3 py-2">
              <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                {generatedUrl}
              </span>
              <button
                onClick={handleCopyUrl}
                className="shrink-0 rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <button
            onClick={handleCreate}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating...
              </>
            ) : generatedUrl ? (
              "Create New Link"
            ) : (
              "Create & Copy Link"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
