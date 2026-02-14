"use client";

import { forwardRef, useCallback, useImperativeHandle, useRef, useState } from "react";
import { Upload, X, CheckCircle, AlertCircle } from "lucide-react";

interface UploadButtonProps {
  currentPath: string;
  onUploadComplete: () => void;
}

export interface UploadButtonHandle {
  addFiles: (files: FileList | File[]) => void;
}

interface UploadFile {
  file: File;
  status: "pending" | "uploading" | "done" | "error";
  progress: number; // 0-100
  error?: string;
}

function uploadFileWithProgress(
  file: File,
  targetPath: string,
  onProgress: (percent: number) => void
): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.upload.addEventListener("progress", (e) => {
      if (e.lengthComputable) {
        const percent = Math.round((e.loaded / e.total) * 100);
        onProgress(percent);
      }
    });

    xhr.addEventListener("load", () => {
      try {
        const data = JSON.parse(xhr.responseText);
        resolve({ ok: xhr.status >= 200 && xhr.status < 300, data });
      } catch {
        resolve({ ok: false, data: { error: "Invalid response" } });
      }
    });

    xhr.addEventListener("error", () => reject(new Error("Network error")));
    xhr.addEventListener("abort", () => reject(new Error("Upload aborted")));

    // Send raw file body — no FormData, no memory buffering on server
    const params = new URLSearchParams({ path: targetPath, filename: file.name });
    xhr.open("POST", `/api/files/upload?${params.toString()}`);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.send(file);
  });
}

export const UploadButton = forwardRef<UploadButtonHandle, UploadButtonProps>(function UploadButton({ currentPath, onUploadComplete }, ref) {
  const [isOpen, setIsOpen] = useState(false);
  const [uploads, setUploads] = useState<UploadFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const addFiles = useCallback((files: FileList | File[]) => {
    const newUploads: UploadFile[] = Array.from(files).map((file) => ({
      file,
      status: "pending" as const,
      progress: 0,
    }));
    setUploads((prev) => [...prev, ...newUploads]);
    setIsOpen(true);
  }, []);

  useImperativeHandle(ref, () => ({ addFiles }), [addFiles]);

  const removeFile = useCallback((index: number) => {
    setUploads((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleUpload = async () => {
    if (uploads.length === 0 || uploading) return;
    setUploading(true);

    const pendingIndices = uploads
      .map((u, i) => (u.status === "pending" ? i : -1))
      .filter((i) => i >= 0);

    setUploads((prev) =>
      prev.map((u) => (u.status === "pending" ? { ...u, status: "uploading" as const, progress: 0 } : u))
    );

    let anySuccess = false;

    for (const idx of pendingIndices) {
      const u = uploads[idx];
      try {
        const result = await uploadFileWithProgress(
          u.file,
          currentPath || "/",
          (percent) => {
            setUploads((prev) =>
              prev.map((item, i) => (i === idx ? { ...item, progress: percent } : item))
            );
          }
        );

        const results = result.data.results as Array<{ success: boolean; error?: string }> | undefined;

        if (result.ok && results?.[0]?.success) {
          anySuccess = true;
          setUploads((prev) =>
            prev.map((item, i) => (i === idx ? { ...item, status: "done" as const, progress: 100 } : item))
          );
        } else {
          const errMsg = results?.[0]?.error || (result.data.error as string) || "Upload failed";
          setUploads((prev) =>
            prev.map((item, i) => (i === idx ? { ...item, status: "error" as const, error: errMsg } : item))
          );
        }
      } catch {
        setUploads((prev) =>
          prev.map((item, i) => (i === idx ? { ...item, status: "error" as const, error: "Network error" } : item))
        );
      }
    }

    if (anySuccess) {
      onUploadComplete();
      setTimeout(() => {
        setUploads((prev) => prev.filter((u) => u.status !== "done"));
      }, 2000);
    }
    setUploading(false);
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  };

  const pendingCount = uploads.filter((u) => u.status === "pending").length;
  const uploadingCount = uploads.filter((u) => u.status === "uploading").length;

  // Overall progress for uploading files
  const overallProgress = uploading
    ? Math.round(
        uploads
          .filter((u) => u.status === "uploading" || u.status === "done")
          .reduce((sum, u) => sum + u.progress, 0) /
          Math.max(uploads.filter((u) => u.status !== "pending" && u.status !== "error").length, 1)
      )
    : 0;

  return (
    <>
      {/* Upload FAB */}
      <button
        onClick={() => {
          if (isOpen) {
            setIsOpen(false);
          } else {
            fileInputRef.current?.click();
          }
        }}
        className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-all hover:scale-105 hover:shadow-xl active:scale-95 md:bottom-6"
        title="Upload files"
      >
        {uploading ? (
          <span className="text-xs font-bold">{overallProgress}%</span>
        ) : isOpen ? (
          <X className="h-6 w-6" />
        ) : (
          <Upload className="h-6 w-6" />
        )}
        {/* Circular progress ring on FAB */}
        {uploading && (
          <svg className="absolute inset-0 h-14 w-14 -rotate-90">
            <circle
              cx="28" cy="28" r="24"
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.2"
              strokeWidth="3"
            />
            <circle
              cx="28" cy="28" r="24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 24}
              strokeDashoffset={2 * Math.PI * 24 * (1 - overallProgress / 100)}
              className="transition-all duration-300"
            />
          </svg>
        )}
      </button>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) addFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {/* Upload Panel */}
      {isOpen && uploads.length > 0 && (
        <div
          className="fixed bottom-[calc(9rem+env(safe-area-inset-bottom,0px))] right-4 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-border bg-card shadow-2xl md:bottom-24"
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <span className="text-sm font-medium">
              Upload to {currentPath || "/"}
              {uploading && (
                <span className="ml-2 text-xs text-muted-foreground">
                  {uploadingCount} uploading
                </span>
              )}
            </span>
            <button onClick={() => { setIsOpen(false); setUploads([]); }} className="text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="max-h-60 overflow-y-auto p-2">
            {uploads.map((u, i) => (
              <div key={`${u.file.name}-${i}`} className="rounded px-2 py-1.5 text-xs">
                <div className="flex items-center gap-2">
                  {u.status === "pending" && <Upload className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
                  {u.status === "uploading" && (
                    <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center text-[10px] font-bold text-blue-500">
                      {u.progress}%
                    </span>
                  )}
                  {u.status === "done" && <CheckCircle className="h-3.5 w-3.5 shrink-0 text-green-500" />}
                  {u.status === "error" && <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-500" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-foreground">{u.file.name}</p>
                    <p className="text-muted-foreground">
                      {u.error
                        ? u.error
                        : u.status === "uploading"
                          ? `${formatSize(Math.round(u.file.size * u.progress / 100))} / ${formatSize(u.file.size)}`
                          : formatSize(u.file.size)}
                    </p>
                  </div>
                  {u.status === "pending" && (
                    <button onClick={() => removeFile(i)} className="text-muted-foreground hover:text-foreground">
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
                {/* Progress bar */}
                {u.status === "uploading" && (
                  <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-blue-500 transition-all duration-300"
                      style={{ width: `${u.progress}%` }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>

          {pendingCount > 0 && (
            <div className="border-t border-border p-3">
              <button
                onClick={handleUpload}
                disabled={uploading}
                className="w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
              >
                {uploading ? "Uploading..." : `Upload ${pendingCount} file${pendingCount > 1 ? "s" : ""}`}
              </button>
            </div>
          )}
        </div>
      )}

    </>
  );
});
