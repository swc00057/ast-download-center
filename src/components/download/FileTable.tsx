"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Folder,
  FolderLock,
  File,
  FileText,
  Image,
  Film,
  Music,
  Archive,
  Disc,
  Binary,
  FileCode,
  FileJson,
  Sheet,
  Presentation,
  FolderOpen,
  FolderPlus,
  X,
  Check,
  ClipboardPaste,
} from "lucide-react";
import { ContextMenu, type ContextMenuAction, type ClipboardState } from "./ContextMenu";
import { AnimatedCheckbox } from "@/components/ui/animated-checkbox";
import { formatBytes, formatDate, getFileIconName } from "@/lib/format";
import type { FileItem } from "@/types/files";
import { toast } from "sonner";

type SortField = "name" | "size" | "modifiedAt";
type SortOrder = "asc" | "desc";

interface FileTableProps {
  files: FileItem[];
  sortBy: SortField;
  sortOrder: SortOrder;
  onSort: (field: SortField) => void;
  onNavigate: (path: string) => void;
  onRefresh: () => void;
  isSearching: boolean;
  isAdmin?: boolean;
  isGuest?: boolean;
  canWrite?: boolean;
  onContextMenuAction?: (action: ContextMenuAction, file: FileItem) => void;
  selectedPaths?: Set<string>;
  onSelectionChange?: (paths: Set<string>) => void;
  onPreview?: (file: FileItem) => void;
  onNewFolder?: () => void;
  clipboard?: ClipboardState | null;
  currentPath?: string;
  onPaste?: (targetDir: string) => void;
  onFileCopy?: (paths: string[]) => void;
  onFileCut?: (paths: string[]) => void;
}

const iconComponents: Record<string, React.ComponentType<{ className?: string }>> = {
  File,
  FileText,
  Image,
  Film,
  Music,
  Archive,
  Disc,
  Binary,
  FileCode,
  FileJson,
  Sheet,
  Presentation,
};

function FileIcon({ extension, isDirectory, isHidden }: { extension: string | null; isDirectory: boolean; isHidden?: boolean }) {
  if (isDirectory) {
    if (isHidden) {
      return <FolderLock className="h-4 w-4 text-amber-500/70" />;
    }
    return <Folder className="h-4 w-4 text-amber-500" />;
  }
  const iconName = getFileIconName(extension || "");
  const Icon = iconComponents[iconName] || File;
  return <Icon className="h-4 w-4 text-muted-foreground" />;
}

function SortIcon({
  field,
  sortBy,
  sortOrder,
}: {
  field: SortField;
  sortBy: SortField;
  sortOrder: SortOrder;
}) {
  if (field !== sortBy) return <ArrowUpDown className="h-3 w-3" />;
  return sortOrder === "asc" ? (
    <ArrowUp className="h-3 w-3" />
  ) : (
    <ArrowDown className="h-3 w-3" />
  );
}

function InlineRename({
  name,
  onConfirm,
  onCancel,
}: {
  name: string;
  onConfirm: (newName: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(name);
  const inputRef = useCallback(
    (el: HTMLInputElement | null) => {
      if (!el) return;
      el.focus();
      const dotIndex = name.lastIndexOf(".");
      if (dotIndex > 0) {
        el.setSelectionRange(0, dotIndex);
      } else {
        el.select();
      }
    },
    [name]
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (value.trim() && value !== name) {
        onConfirm(value.trim());
      } else {
        onCancel();
      }
    } else if (e.key === "Escape") {
      onCancel();
    }
  };

  return (
    <div className="flex items-center gap-1">
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={onCancel}
        className="h-6 w-full min-w-0 rounded border border-primary bg-background px-1.5 text-sm text-foreground outline-none"
        onClick={(e) => e.stopPropagation()}
      />
      <button
        onMouseDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (value.trim() && value !== name) onConfirm(value.trim());
          else onCancel();
        }}
        className="shrink-0 text-green-500 hover:text-green-400"
      >
        <Check className="h-4 w-4" />
      </button>
      <button
        onMouseDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onCancel();
        }}
        className="shrink-0 text-muted-foreground hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

function DeleteConfirm({
  file,
  onConfirm,
  onCancel,
}: {
  file: FileItem;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-background/80 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-lg border border-border bg-card p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-base font-semibold text-foreground">Delete {file.isDirectory ? "Folder" : "File"}</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Move <span className="font-medium text-foreground">{file.name}</span> to trash?
          {file.isDirectory && " All contents will be moved."}
          {" "}Items are permanently deleted after 30 days.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="rounded-md border border-border px-3 py-1.5 text-sm transition-colors hover:bg-accent"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="rounded-md bg-red-600 px-3 py-1.5 text-sm text-white transition-colors hover:bg-red-700"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

function BgContextMenu({
  position,
  onClose,
  onNewFolder,
  clipboard,
  onPaste,
}: {
  position: { x: number; y: number };
  onClose: () => void;
  onNewFolder: () => void;
  clipboard?: ClipboardState | null;
  onPaste?: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [onClose]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return (
    <div
      ref={menuRef}
      className="fixed z-[400] min-w-[160px] rounded-lg border border-border bg-card py-1 shadow-xl"
      style={{ top: position.y, left: position.x }}
    >
      <button
        onClick={(e) => {
          e.stopPropagation();
          onNewFolder();
        }}
        className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs text-foreground/80 transition-colors hover:bg-accent hover:text-foreground"
      >
        <FolderPlus className="h-3.5 w-3.5" />
        New Folder
      </button>
      {clipboard && onPaste && (
        <>
          <div className="my-1 border-t border-border" />
          <button
            onClick={(e) => {
              e.stopPropagation();
              onClose();
              onPaste();
            }}
            className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs text-foreground/80 transition-colors hover:bg-accent hover:text-foreground"
          >
            <ClipboardPaste className="h-3.5 w-3.5" />
            Paste ({clipboard.paths.length} item{clipboard.paths.length > 1 ? "s" : ""})
          </button>
        </>
      )}
    </div>
  );
}

export function FileTable({
  files,
  sortBy,
  sortOrder,
  onSort,
  onNavigate,
  onRefresh,
  isSearching,
  isAdmin = false,
  isGuest = false,
  canWrite = true,
  onContextMenuAction,
  selectedPaths,
  onSelectionChange,
  onPreview,
  onNewFolder,
  clipboard,
  currentPath,
  onPaste,
  onFileCopy,
  onFileCut,
}: FileTableProps) {
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [deletingFile, setDeletingFile] = useState<FileItem | null>(null);
  const [contextMenu, setContextMenu] = useState<{ file: FileItem; x: number; y: number } | null>(null);
  const [bgContextMenu, setBgContextMenu] = useState<{ x: number; y: number } | null>(null);
  const [dragOverPath, setDragOverPath] = useState<string | null>(null);
  const [draggingPath, setDraggingPath] = useState<string | null>(null);

  const hasSelection = !!selectedPaths && !!onSelectionChange;
  const allSelected = hasSelection && files.length > 0 && files.every((f) => selectedPaths!.has(f.path));
  const someSelected = hasSelection && files.some((f) => selectedPaths!.has(f.path)) && !allSelected;

  const toggleSelectAll = useCallback(() => {
    if (!onSelectionChange) return;
    if (allSelected) {
      const next = new Set(selectedPaths);
      for (const f of files) next.delete(f.path);
      onSelectionChange(next);
    } else {
      const next = new Set(selectedPaths);
      for (const f of files) next.add(f.path);
      onSelectionChange(next);
    }
  }, [files, selectedPaths, allSelected, onSelectionChange]);

  const toggleSelect = useCallback(
    (path: string) => {
      if (!onSelectionChange || !selectedPaths) return;
      const next = new Set(selectedPaths);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      onSelectionChange(next);
    },
    [selectedPaths, onSelectionChange]
  );

  const handleContextMenu = useCallback(
    (e: React.MouseEvent, file: FileItem) => {
      e.preventDefault();
      e.stopPropagation();
      setBgContextMenu(null);
      setContextMenu({ file, x: e.clientX, y: e.clientY });
    },
    []
  );

  const handleMoveFile = useCallback(
    async (sourcePath: string, targetDir: string) => {
      try {
        const res = await fetch("/api/files/move", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sourcePath, targetDir }),
        });
        if (!res.ok) {
          const data = await res.json();
          toast.error(data.error || "Move failed");
          return;
        }
        toast.success("Moved successfully");
        onRefresh();
      } catch {
        toast.error("Move failed");
      }
    },
    [onRefresh]
  );

  const handleDragStart = useCallback(
    (e: React.DragEvent, file: FileItem) => {
      if (!canWrite) {
        e.preventDefault();
        return;
      }
      e.dataTransfer.setData("application/x-file-path", file.path);
      e.dataTransfer.effectAllowed = "move";
      setDraggingPath(file.path);
    },
    [canWrite]
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent, file: FileItem) => {
      if (!file.isDirectory) return;
      if (!e.dataTransfer.types.includes("application/x-file-path")) return;
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = "move";
      setDragOverPath(file.path);
    },
    []
  );

  const handleDragLeave = useCallback(() => {
    setDragOverPath(null);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent, targetFile: FileItem) => {
      e.preventDefault();
      e.stopPropagation();
      setDragOverPath(null);
      setDraggingPath(null);
      if (!targetFile.isDirectory) return;
      const sourcePath = e.dataTransfer.getData("application/x-file-path");
      if (!sourcePath || sourcePath === targetFile.path) return;
      // Don't move into own child
      if (targetFile.path.startsWith(sourcePath + "/")) return;
      handleMoveFile(sourcePath, targetFile.path);
    },
    [handleMoveFile]
  );

  const handleDragEnd = useCallback(() => {
    setDragOverPath(null);
    setDraggingPath(null);
  }, []);

  const handleBgContextMenu = useCallback(
    (e: React.MouseEvent) => {
      if (!canWrite || !onNewFolder) return;
      e.preventDefault();
      setContextMenu(null);
      setBgContextMenu({ x: e.clientX, y: e.clientY });
    },
    [canWrite, onNewFolder]
  );

  const handleContextMenuAction = useCallback(
    (action: ContextMenuAction, file: FileItem) => {
      if (action === "rename") {
        setRenamingPath(file.path);
        return;
      }
      if (action === "delete") {
        setDeletingFile(file);
        return;
      }
      if (action === "open" && file.isDirectory) {
        onNavigate(file.path);
        return;
      }
      if (action === "download" && !file.isDirectory) {
        window.open(`/api/files/download?path=${encodeURIComponent(file.path)}`, "_blank");
        return;
      }
      if (action === "copy") {
        onFileCopy?.([file.path]);
        return;
      }
      if (action === "cut") {
        onFileCut?.([file.path]);
        return;
      }
      if (action === "paste" && file.isDirectory) {
        onPaste?.(file.path);
        return;
      }
      onContextMenuAction?.(action, file);
    },
    [onNavigate, onContextMenuAction, onFileCopy, onFileCut, onPaste]
  );

  const handleRename = useCallback(
    async (file: FileItem, newName: string) => {
      setRenamingPath(null);
      try {
        const res = await fetch("/api/files/rename", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: file.path, newName }),
        });
        if (!res.ok) {
          const data = await res.json();
          toast.error(data.error || "Rename failed");
          return;
        }
        toast.success("Renamed successfully");
        onRefresh();
      } catch {
        toast.error("Rename failed");
      }
    },
    [onRefresh]
  );

  const handleDelete = useCallback(
    async (file: FileItem) => {
      setDeletingFile(null);
      try {
        const res = await fetch("/api/files/delete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: file.path }),
        });
        if (!res.ok) {
          const data = await res.json();
          toast.error(data.error || "Delete failed");
          return;
        }
        toast.success("Moved to trash");
        onRefresh();
      } catch {
        toast.error("Delete failed");
      }
    },
    [onRefresh]
  );

  if (files.length === 0) {
    return (
      <>
        <div
          data-file-table
          className="flex flex-col items-center justify-center rounded-lg border border-border bg-card/50 py-20 text-muted-foreground"
          onContextMenu={handleBgContextMenu}
        >
          <FolderOpen className="mb-3 h-12 w-12 opacity-30" />
          <p className="text-sm">
            {isSearching ? "No search results found" : "This folder is empty"}
          </p>
        </div>
        {bgContextMenu && (
          <BgContextMenu
            position={bgContextMenu}
            onClose={() => setBgContextMenu(null)}
            onNewFolder={() => { setBgContextMenu(null); onNewFolder?.(); }}
            clipboard={clipboard}
            onPaste={currentPath !== undefined && onPaste ? () => onPaste(currentPath) : undefined}
          />
        )}
      </>
    );
  }

  return (
    <>
      <div data-file-table className="overflow-hidden rounded-lg border border-border bg-card/50" onContextMenu={handleBgContextMenu}>
        <table className="w-full table-fixed text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              {hasSelection && (
                <th className="w-8 py-2 pl-2 pr-2 md:w-10 md:pl-4">
                  <div className="flex h-5 items-center">
                    <AnimatedCheckbox
                      checked={allSelected}
                      indeterminate={someSelected}
                      onChange={toggleSelectAll}
                    />
                  </div>
                </th>
              )}
              <th className="w-full py-2 pr-4 pl-2">
                <button
                  onClick={() => onSort("name")}
                  className="inline-flex items-center gap-1 hover:text-foreground"
                >
                  Name
                  <SortIcon field="name" sortBy={sortBy} sortOrder={sortOrder} />
                </button>
              </th>
              <th className="hidden w-24 whitespace-nowrap py-2 pr-4 md:table-cell">
                <button
                  onClick={() => onSort("size")}
                  className="inline-flex items-center gap-1 hover:text-foreground"
                >
                  Size
                  <SortIcon field="size" sortBy={sortBy} sortOrder={sortOrder} />
                </button>
              </th>
              <th className="hidden w-40 whitespace-nowrap py-2 pr-4 md:table-cell">
                <button
                  onClick={() => onSort("modifiedAt")}
                  className="inline-flex items-center gap-1 hover:text-foreground"
                >
                  Modified
                  <SortIcon field="modifiedAt" sortBy={sortBy} sortOrder={sortOrder} />
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {files.map((file) => (
              <tr
                key={file.path}
                draggable={canWrite && renamingPath !== file.path}
                onDragStart={(e) => handleDragStart(e, file)}
                onDragOver={(e) => handleDragOver(e, file)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, file)}
                onDragEnd={handleDragEnd}
                className={`group border-b border-border/50 transition-colors ${
                  dragOverPath === file.path
                    ? "bg-primary/20 ring-1 ring-inset ring-primary"
                    : draggingPath === file.path
                      ? "opacity-40"
                      : clipboard?.mode === "cut" && clipboard.paths.includes(file.path)
                        ? "opacity-40"
                        : file.isDirectory
                          ? "cursor-pointer hover:bg-accent/50"
                          : "hover:bg-accent/30"
                }`}
                onClick={file.isDirectory && renamingPath !== file.path ? () => onNavigate(file.path) : undefined}
                onContextMenu={(e) => handleContextMenu(e, file)}
              >
                {hasSelection && (
                  <td className="w-10 py-3 pl-2 pr-2 md:py-2.5 md:pl-4">
                    <div className="flex h-5 items-center">
                      <AnimatedCheckbox
                        checked={selectedPaths!.has(file.path)}
                        onChange={() => toggleSelect(file.path)}
                      />
                    </div>
                  </td>
                )}
                <td className="max-w-0 py-3 pr-4 pl-2 md:py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0"><FileIcon extension={file.extension} isDirectory={file.isDirectory} isHidden={file.isHidden} /></span>
                    {renamingPath === file.path ? (
                      <InlineRename
                        name={file.name}
                        onConfirm={(newName) => handleRename(file, newName)}
                        onCancel={() => setRenamingPath(null)}
                      />
                    ) : (
                      <span
                        className={`min-w-0 truncate ${
                          file.isDirectory
                            ? "font-medium text-foreground"
                            : "text-foreground/80"
                        } ${!file.isDirectory && onPreview ? "cursor-pointer hover:underline" : ""}`}
                        onClick={
                          !file.isDirectory && onPreview
                            ? (e) => {
                                e.stopPropagation();
                                onPreview(file);
                              }
                            : undefined
                        }
                      >
                        {file.name}
                      </span>
                    )}
                  </div>
                </td>
                <td className="hidden whitespace-nowrap py-2.5 pr-4 text-muted-foreground md:table-cell">
                  {file.isDirectory ? "--" : formatBytes(file.size)}
                </td>
                <td className="hidden whitespace-nowrap py-2.5 pr-4 text-muted-foreground md:table-cell">
                  {formatDate(file.modifiedAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {deletingFile && (
        <DeleteConfirm
          file={deletingFile}
          onConfirm={() => handleDelete(deletingFile)}
          onCancel={() => setDeletingFile(null)}
        />
      )}

      {contextMenu && (
        <ContextMenu
          file={contextMenu.file}
          position={{ x: contextMenu.x, y: contextMenu.y }}
          isAdmin={isAdmin}
          isGuest={isGuest}
          canWrite={canWrite}
          clipboard={clipboard ?? null}
          onClose={() => setContextMenu(null)}
          onAction={handleContextMenuAction}
        />
      )}

      {bgContextMenu && (
        <BgContextMenu
          position={bgContextMenu}
          onClose={() => setBgContextMenu(null)}
          onNewFolder={() => { setBgContextMenu(null); onNewFolder?.(); }}
        />
      )}
    </>
  );
}
