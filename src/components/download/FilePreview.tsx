"use client";

import { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Loader2,
  Download,
  Maximize2,
  Minimize2,
  FileText,
  Image as ImageIcon,
  Film,
  Music,
} from "lucide-react";
import type { FileItem } from "@/types/files";

interface FilePreviewProps {
  file: FileItem | null;
  onClose: () => void;
}

type PreviewType = "image" | "video" | "audio" | "pdf" | "text" | "unsupported";

const imageExts = new Set(["jpg", "jpeg", "png", "gif", "svg", "webp", "bmp", "ico"]);
const videoExts = new Set(["mp4", "webm", "ogg", "mov"]);
const audioExts = new Set(["mp3", "wav", "ogg", "flac", "aac", "m4a", "webm"]);
const pdfExts = new Set(["pdf"]);
const textExts = new Set([
  "txt", "md", "log", "csv", "json", "xml", "html", "css", "js", "ts",
  "jsx", "tsx", "py", "java", "c", "cpp", "h", "rs", "go", "sh", "yaml",
  "yml", "toml", "ini", "conf", "cfg", "env", "gitignore", "dockerfile",
  "makefile",
]);

function getPreviewType(extension: string | null): PreviewType {
  if (!extension) return "unsupported";
  const ext = extension.toLowerCase();
  if (imageExts.has(ext)) return "image";
  if (videoExts.has(ext)) return "video";
  if (audioExts.has(ext)) return "audio";
  if (pdfExts.has(ext)) return "pdf";
  if (textExts.has(ext)) return "text";
  return "unsupported";
}

const previewTypeIcons: Record<PreviewType, typeof FileText> = {
  image: ImageIcon,
  video: Film,
  audio: Music,
  pdf: FileText,
  text: FileText,
  unsupported: FileText,
};

export function FilePreview({ file, onClose }: FilePreviewProps) {
  const [fullscreen, setFullscreen] = useState(false);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [textLoading, setTextLoading] = useState(false);
  const [textError, setTextError] = useState("");

  const previewType = file ? getPreviewType(file.extension) : "unsupported";
  const previewUrl = file ? `/api/files/preview?path=${encodeURIComponent(file.path)}` : "";

  // Fetch text content for text files
  useEffect(() => {
    if (!file || previewType !== "text") {
      setTextContent(null);
      return;
    }

    setTextLoading(true);
    setTextError("");
    (async () => {
      try {
        const res = await fetch(previewUrl);
        if (!res.ok) throw new Error("Failed to load file");
        const text = await res.text();
        setTextContent(text);
      } catch {
        setTextError("Failed to load file content");
      } finally {
        setTextLoading(false);
      }
    })();
  }, [file, previewType, previewUrl]);

  // ESC to close
  useEffect(() => {
    if (!file) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (fullscreen) setFullscreen(false);
        else onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [file, fullscreen, onClose]);

  const handleDownload = useCallback(() => {
    if (!file) return;
    const a = document.createElement("a");
    a.href = `/api/files/download?path=${encodeURIComponent(file.path)}`;
    a.download = file.name;
    a.click();
  }, [file]);

  return (
    <AnimatePresence>
      {file && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            onClick={(e) => e.stopPropagation()}
            className={`flex flex-col overflow-hidden rounded-xl border border-border bg-background shadow-2xl ${
              fullscreen
                ? "h-full w-full rounded-none"
                : "max-h-[90vh] w-full max-w-4xl"
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
              <div className="flex items-center gap-2 truncate">
                {(() => {
                  const Icon = previewTypeIcons[previewType];
                  return <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />;
                })()}
                <span className="truncate text-sm font-medium">{file.name}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleDownload}
                  title="Download"
                  className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <Download className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setFullscreen(!fullscreen)}
                  title={fullscreen ? "Exit fullscreen" : "Fullscreen"}
                  className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  {fullscreen ? (
                    <Minimize2 className="h-4 w-4" />
                  ) : (
                    <Maximize2 className="h-4 w-4" />
                  )}
                </button>
                <button
                  onClick={onClose}
                  title="Close"
                  className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-auto">
              {previewType === "image" && (
                <div className="flex items-center justify-center p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt={file.name}
                    className="max-h-[75vh] max-w-full rounded object-contain"
                    loading="lazy"
                  />
                </div>
              )}

              {previewType === "video" && (
                <div className="flex items-center justify-center bg-black p-4">
                  <video
                    src={previewUrl}
                    controls
                    autoPlay
                    className="max-h-[75vh] max-w-full"
                  >
                    Your browser does not support video playback.
                  </video>
                </div>
              )}

              {previewType === "audio" && (
                <div className="flex flex-col items-center justify-center gap-4 p-8">
                  <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary/10">
                    <Music className="h-12 w-12 text-primary" />
                  </div>
                  <p className="text-sm font-medium">{file.name}</p>
                  <audio src={previewUrl} controls autoPlay className="w-full max-w-md">
                    Your browser does not support audio playback.
                  </audio>
                </div>
              )}

              {previewType === "pdf" && (
                <iframe
                  src={previewUrl}
                  title={file.name}
                  className="h-[75vh] w-full"
                />
              )}

              {previewType === "text" && (
                <div className="p-4">
                  {textLoading ? (
                    <div className="flex items-center justify-center py-12">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : textError ? (
                    <div className="py-12 text-center text-sm text-red-500">{textError}</div>
                  ) : (
                    <pre className="max-h-[70vh] overflow-auto rounded-lg bg-muted/30 p-4 text-xs leading-relaxed text-foreground/90">
                      <code>{textContent}</code>
                    </pre>
                  )}
                </div>
              )}

              {previewType === "unsupported" && (
                <div className="flex flex-col items-center justify-center gap-3 py-16">
                  <FileText className="h-12 w-12 text-muted-foreground/30" />
                  <p className="text-sm text-muted-foreground">
                    Preview not available for this file type
                  </p>
                  <button
                    onClick={handleDownload}
                    className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download File
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
