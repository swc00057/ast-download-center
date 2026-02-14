"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DotPattern } from "@/components/ui/dot-pattern";
import { Header } from "@/components/download/Header";
import { Sidebar } from "@/components/download/Sidebar";
import { Breadcrumb } from "@/components/download/Breadcrumb";
import { FileTable } from "@/components/download/FileTable";
import { UploadButton, type UploadButtonHandle } from "@/components/download/UploadButton";
import { UserManagement } from "@/components/download/UserManagement";
import { PermissionManager } from "@/components/download/PermissionManager";
import { FilePreview } from "@/components/download/FilePreview";
import { SelectionBar } from "@/components/download/SelectionBar";
import { ActivityLog } from "@/components/download/ActivityLog";
import { Upload, FolderPlus, EyeOff, X, ClipboardPaste } from "lucide-react";
import { PasteConflictDialog } from "@/components/download/PasteConflictDialog";
import type { ClipboardState } from "@/components/download/ContextMenu";
import { LoginModal } from "@/components/download/LoginModal";
import { ShareDialog } from "@/components/download/ShareDialog";
import { TrashView, type TrashItem } from "@/components/download/TrashView";
import type { FileItem } from "@/types/files";
import type { ContextMenuAction } from "@/components/download/ContextMenu";
import { copyToClipboard } from "@/lib/clipboard";
import { toast } from "sonner";

type SortField = "name" | "size" | "modifiedAt";
type SortOrder = "asc" | "desc";

export default function Home() {
  // Auth state
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [username, setUsername] = useState("");
  const [userRole, setUserRole] = useState<string>("user");

  // Derived role flags
  const isAdmin = userRole === "admin";
  const isGuest = userRole === "guest";

  // File browsing state
  const [currentPath, setCurrentPath] = useState("");
  const [files, setFiles] = useState<FileItem[]>([]);
  const [stats, setStats] = useState({
    totalFiles: 0,
    totalFolders: 0,
    totalSize: 0,
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortField>("name");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [loading, setLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderHidden, setNewFolderHidden] = useState(false);
  const [sidebarKey, setSidebarKey] = useState(0);
  const [canWrite, setCanWrite] = useState(false);

  // Mobile sidebar
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // New feature state
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [previewFile, setPreviewFile] = useState<FileItem | null>(null);
  const [showUserManagement, setShowUserManagement] = useState(false);
  const [showActivityLog, setShowActivityLog] = useState(false);
  const [permissionTarget, setPermissionTarget] = useState<{
    userId?: number;
    directory?: string;
    mode: "user" | "directory";
  } | null>(null);

  // Share dialog state
  const [shareDialogFile, setShareDialogFile] = useState<FileItem | null>(null);

  // Trash state
  const [trashItems, setTrashItems] = useState<TrashItem[]>([]);
  const [trashCount, setTrashCount] = useState(0);

  // Clipboard state for copy/cut/paste
  const [clipboard, setClipboard] = useState<ClipboardState | null>(null);
  const [pasteConflict, setPasteConflict] = useState<{
    fileName: string;
    currentIndex: number;
    totalCount: number;
  } | null>(null);
  const [applyToAll, setApplyToAll] = useState(false);
  const applyToAllActionRef = useRef<"overwrite" | "skip" | null>(null);
  const conflictResolverRef = useRef<((action: "overwrite" | "skip") => void) | null>(null);

  // Refs
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragCounter = useRef(0);
  const uploadRef = useRef<UploadButtonHandle>(null);
  const skipHistoryPush = useRef(false);
  const newFolderInputRef = useRef<HTMLInputElement>(null);
  const mainRef = useRef<HTMLElement>(null);

  // Main area context menu for paste
  const [mainContextMenu, setMainContextMenu] = useState<{ x: number; y: number } | null>(null);
  const mainMenuRef = useRef<HTMLDivElement>(null);

  // Check auth status on mount
  useEffect(() => {
    fetch("/api/auth/status")
      .then((res) => res.json())
      .then((data) => {
        setAuthenticated(data.authenticated);
        if (data.authenticated) {
          setUsername(data.user.username);
          setUserRole(data.user.role || "user");
        }
      })
      .catch(() => setAuthenticated(false))
      .finally(() => setAuthChecked(true));
  }, []);

  const fetchFiles = useCallback(async (path: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/files?path=${encodeURIComponent(path)}`);
      if (res.status === 401) {
        setAuthenticated(false);
        setUsername("");
        return;
      }
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setFiles(data.files || []);
      setStats(
        data.stats || { totalFiles: 0, totalFolders: 0, totalSize: 0 }
      );
      setCanWrite(data.canWrite ?? true);
    } catch {
      setFiles([]);
      setStats({ totalFiles: 0, totalFolders: 0, totalSize: 0 });
    } finally {
      setLoading(false);
    }
  }, []);

  const handleLogin = useCallback((user: string, role: string) => {
    setAuthenticated(true);
    setUsername(user);
    setUserRole(role || "user");
    fetchFiles(currentPath);
    setSidebarKey((k) => k + 1);
  }, [fetchFiles, currentPath]);

  const handleLogout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthenticated(false);
    setUsername("");
    setUserRole("user");
    setFiles([]);
    setStats({ totalFiles: 0, totalFolders: 0, totalSize: 0 });
    setSelectedPaths(new Set());
  }, []);

  const fetchTrashCount = useCallback(async () => {
    try {
      const res = await fetch("/api/files/trash?countOnly=true");
      if (res.ok) {
        const data = await res.json();
        setTrashCount(data.count || 0);
      }
    } catch {
      // silent
    }
  }, []);

  const fetchTrash = useCallback(async () => {
    try {
      const res = await fetch("/api/files/trash");
      if (res.ok) {
        const data = await res.json();
        setTrashItems(data.items || []);
        setTrashCount(data.items?.length || 0);
      }
    } catch {
      setTrashItems([]);
    }
  }, []);

  const searchFiles = useCallback(async (query: string) => {
    setLoading(true);
    setIsSearching(true);
    try {
      const res = await fetch(
        `/api/files/search?q=${encodeURIComponent(query)}`
      );
      if (!res.ok) throw new Error("Failed to search");
      const data = await res.json();
      setFiles(data.results || []);
    } catch {
      setFiles([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!searchQuery) {
      setIsSearching(false);
      if (currentPath !== "__trash__") {
        fetchFiles(currentPath);
      }
      fetchTrashCount();
      return;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      searchFiles(searchQuery);
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [currentPath, searchQuery, fetchFiles, searchFiles, fetchTrashCount]);

  // Browser history: push state on path change
  useEffect(() => {
    if (skipHistoryPush.current) {
      skipHistoryPush.current = false;
      return;
    }
    if (currentPath === "__trash__") {
      window.history.pushState({ path: currentPath }, "", "/?view=trash");
      return;
    }
    const url = currentPath ? `/?path=${encodeURIComponent(currentPath)}` : "/";
    window.history.pushState({ path: currentPath }, "", url);
  }, [currentPath]);

  // Browser history: handle popstate (back/forward)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialPath = params.get("view") === "trash" ? "__trash__" : (params.get("path") || "");
    if (initialPath !== currentPath) {
      skipHistoryPush.current = true;
      setCurrentPath(initialPath);
    }
    window.history.replaceState({ path: initialPath }, "", window.location.href);

    const onPopState = (e: PopStateEvent) => {
      const path = e.state?.path ?? "";
      skipHistoryPush.current = true;
      setSearchQuery("");
      setCurrentPath(path);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleNavigate = useCallback((path: string) => {
    setSearchQuery("");
    setCurrentPath(path);
    if (path === "__trash__") {
      fetchTrash();
    }
  }, [fetchTrash]);

  const handleRefresh = useCallback(() => {
    if (currentPath === "__trash__") {
      fetchTrash();
    } else {
      fetchFiles(currentPath);
    }
    fetchTrashCount();
    setSidebarKey((k) => k + 1);
  }, [currentPath, fetchFiles, fetchTrash, fetchTrashCount]);

  const handleUploadComplete = useCallback(() => {
    fetchFiles(currentPath);
    setSidebarKey((k) => k + 1);
  }, [currentPath, fetchFiles]);

  const handleCreateFolder = useCallback(async () => {
    const name = newFolderName.trim();
    if (!name) return;
    try {
      const res = await fetch("/api/files/mkdir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: currentPath || "/", name, hidden: newFolderHidden }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Failed to create folder");
        return;
      }
      setShowNewFolder(false);
      setNewFolderName("");
      setNewFolderHidden(false);
      toast.success("Folder created");
      fetchFiles(currentPath);
      setSidebarKey((k) => k + 1);
    } catch {
      toast.error("Failed to create folder");
    }
  }, [newFolderName, newFolderHidden, currentPath, fetchFiles]);

  // Global drag & drop
  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      e.preventDefault();
      dragCounter.current++;
      if (e.dataTransfer?.types.includes("Files")) setIsDragging(true);
    };
    const onDragLeave = (e: DragEvent) => {
      e.preventDefault();
      dragCounter.current--;
      if (dragCounter.current === 0) setIsDragging(false);
    };
    const onDragOver = (e: DragEvent) => e.preventDefault();
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      dragCounter.current = 0;
      setIsDragging(false);
      if (e.dataTransfer?.files.length) {
        uploadRef.current?.addFiles(e.dataTransfer.files);
      }
    };
    document.addEventListener("dragenter", onDragEnter);
    document.addEventListener("dragleave", onDragLeave);
    document.addEventListener("dragover", onDragOver);
    document.addEventListener("drop", onDrop);
    return () => {
      document.removeEventListener("dragenter", onDragEnter);
      document.removeEventListener("dragleave", onDragLeave);
      document.removeEventListener("dragover", onDragOver);
      document.removeEventListener("drop", onDrop);
    };
  }, []);

  // Auto-focus new folder input
  useEffect(() => {
    if (showNewFolder) {
      newFolderInputRef.current?.focus();
    }
  }, [showNewFolder]);

  const handleSort = useCallback(
    (field: SortField) => {
      if (field === sortBy) {
        setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
      } else {
        setSortBy(field);
        setSortOrder("asc");
      }
    },
    [sortBy]
  );

  // Copy/Cut/Paste handlers
  const handleCopy = useCallback((paths: string[]) => {
    setClipboard({ paths, mode: "copy" });
    setSelectedPaths(new Set());
  }, []);

  const handleCut = useCallback((paths: string[]) => {
    setClipboard({ paths, mode: "cut" });
    setSelectedPaths(new Set());
  }, []);

  const handlePaste = useCallback(async (targetDir: string) => {
    if (!clipboard) return;
    const { paths, mode } = clipboard;

    setApplyToAll(false);
    applyToAllActionRef.current = null;

    for (let i = 0; i < paths.length; i++) {
      const sourcePath = paths[i];
      const endpoint = mode === "copy" ? "/api/files/copy" : "/api/files/move";

      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sourcePath, targetDir }),
        });

        if (res.status === 409) {
          const data = await res.json();
          const conflictName = data.conflictName || sourcePath.split("/").pop();

          // Check if applyToAll is already set
          if (applyToAllActionRef.current) {
            if (applyToAllActionRef.current === "overwrite") {
              // Retry with overwrite
              await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ sourcePath, targetDir, overwrite: true }),
              });
            }
            // skip: do nothing
            continue;
          }

          // Show conflict dialog and wait for user decision
          const action = await new Promise<"overwrite" | "skip">((resolve) => {
            conflictResolverRef.current = resolve;
            setPasteConflict({
              fileName: conflictName,
              currentIndex: i,
              totalCount: paths.length,
            });
          });

          setPasteConflict(null);
          conflictResolverRef.current = null;

          if (action === "overwrite") {
            await fetch(endpoint, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ sourcePath, targetDir, overwrite: true }),
            });
          }
          // skip: do nothing
        } else if (!res.ok) {
          const data = await res.json();
          toast.error(data.error || `${mode === "copy" ? "Copy" : "Move"} failed`);
        }
      } catch {
        toast.error(`${mode === "copy" ? "Copy" : "Move"} failed`);
      }
    }

    // Clean up
    if (mode === "cut") {
      setClipboard(null);
    }
    fetchFiles(currentPath);
    setSidebarKey((k) => k + 1);
  }, [clipboard, fetchFiles, currentPath]);

  const handleConflictOverwrite = useCallback(() => {
    if (applyToAll) {
      applyToAllActionRef.current = "overwrite";
    }
    conflictResolverRef.current?.("overwrite");
  }, [applyToAll]);

  const handleConflictSkip = useCallback(() => {
    if (applyToAll) {
      applyToAllActionRef.current = "skip";
    }
    conflictResolverRef.current?.("skip");
  }, [applyToAll]);

  // Main area right-click handler (for paste outside FileTable)
  const handleMainContextMenu = useCallback(
    (e: React.MouseEvent) => {
      // Only show if clipboard has items and user can write
      if (!clipboard || !canWrite) return;
      // Don't intercept right-clicks on the file table area (it has its own handlers)
      const target = e.target as HTMLElement;
      if (target.closest("[data-file-table]")) return;
      e.preventDefault();
      setMainContextMenu({ x: e.clientX, y: e.clientY });
    },
    [clipboard, canWrite]
  );

  // Close main context menu on outside click / ESC
  useEffect(() => {
    if (!mainContextMenu) return;
    const handleClick = (e: MouseEvent) => {
      if (mainMenuRef.current && !mainMenuRef.current.contains(e.target as Node)) {
        setMainContextMenu(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMainContextMenu(null);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [mainContextMenu]);

  // Context menu action handler
  const handleContextMenuAction = useCallback(
    (action: ContextMenuAction, file: FileItem) => {
      switch (action) {
        case "preview":
          setPreviewFile(file);
          break;
        case "copy-internal-link": {
          (async () => {
            try {
              const res = await fetch("/api/shorten", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ path: file.path }),
              });
              const data = res.ok ? await res.json() : null;
              const url = data?.code
                ? `${window.location.origin}/s/${data.code}`
                : `${window.location.origin}/api/files/download?path=${encodeURIComponent(file.path)}`;
              await copyToClipboard(url);
              toast.success("Internal link copied");
            } catch {
              await copyToClipboard(`${window.location.origin}/api/files/download?path=${encodeURIComponent(file.path)}`);
              toast.success("Internal link copied");
            }
          })();
          break;
        }
        case "copy-external-link": {
          setShareDialogFile(file);
          break;
        }
        case "guest-share":
          if (file.isDirectory) {
            setPermissionTarget({
              directory: file.path,
              mode: "directory",
            });
          }
          break;
        case "toggle-hidden":
          if (file.isDirectory) {
            (async () => {
              try {
                const res = await fetch("/api/files/hidden", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ path: file.path, hidden: !file.isHidden }),
                });
                if (!res.ok) {
                  const data = await res.json();
                  toast.error(data.error || "Failed to update visibility");
                  return;
                }
                toast.success(file.isHidden ? "Folder is now visible" : "Folder is now hidden");
                fetchFiles(currentPath);
                setSidebarKey((k) => k + 1);
              } catch {
                toast.error("Failed to update visibility");
              }
            })();
          }
          break;
      }
    },
    [fetchFiles, currentPath]
  );

  // Open permissions for a user (from UserManagement)
  const handleOpenPermissions = useCallback((userId: number) => {
    setPermissionTarget({ userId, mode: "user" });
  }, []);

  // Clear file selection
  const handleClearSelection = useCallback(() => {
    setSelectedPaths(new Set());
  }, []);

  const sortedFiles = [...files].sort((a, b) => {
    // Folders first
    if (a.isDirectory !== b.isDirectory) {
      return a.isDirectory ? -1 : 1;
    }

    let cmp = 0;
    switch (sortBy) {
      case "name":
        cmp = a.name.localeCompare(b.name);
        break;
      case "size":
        cmp = a.size - b.size;
        break;
      case "modifiedAt":
        cmp =
          new Date(a.modifiedAt).getTime() - new Date(b.modifiedAt).getTime();
        break;
    }
    return sortOrder === "asc" ? cmp : -cmp;
  });

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="relative flex min-h-screen flex-col bg-background font-sans">
        <DotPattern className="opacity-[0.03]" width={24} height={24} cr={1} />
        <LoginModal onLogin={handleLogin} />
      </div>
    );
  }

  return (
    <div className="relative flex h-screen flex-col overflow-hidden bg-background font-sans">
      <DotPattern
        className="opacity-[0.03]"
        width={24}
        height={24}
        cr={1}
      />

      <Header
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        totalFiles={stats.totalFiles}
        totalFolders={stats.totalFolders}
        totalSize={stats.totalSize}
        username={username}
        userRole={userRole}
        isAdmin={isAdmin}
        onLogout={handleLogout}
        onOpenUserManagement={() => setShowUserManagement(true)}
        onOpenActivityLog={() => setShowActivityLog(true)}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
      />

      <div className="flex min-h-0 flex-1">
        <Sidebar
          currentPath={currentPath}
          onNavigate={handleNavigate}
          refreshKey={sidebarKey}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          trashCount={trashCount}
        />

        <main ref={mainRef} className="relative min-h-0 flex-1 overflow-y-auto" onContextMenu={currentPath !== "__trash__" ? handleMainContextMenu : undefined}>
          <div className="mx-auto max-w-6xl">
          {currentPath === "__trash__" ? (
            <div className="px-4 py-4 md:px-6">
              <h2 className="mb-4 text-lg font-semibold">Trash</h2>
              <TrashView items={trashItems} onRefresh={handleRefresh} />
            </div>
          ) : (
          <>
          <div className="flex items-center justify-between px-4 pt-2 md:px-6">
            <Breadcrumb
              currentPath={currentPath}
              onNavigate={handleNavigate}
            />
            {!isSearching && canWrite && (
              <button
                onClick={() => {
                  setShowNewFolder(true);
                  setNewFolderName("");
                  setNewFolderHidden(false);
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">New Folder</span>
              </button>
            )}
          </div>

          <div className="px-4 pb-8 md:px-6">
            {/* New Folder inline input */}
            {showNewFolder && (
              <div className="mb-2 flex items-center gap-2 rounded-md border border-primary/50 bg-accent/30 px-3 py-2">
                <FolderPlus className="h-4 w-4 text-amber-500" />
                <input
                  ref={newFolderInputRef}
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleCreateFolder();
                    if (e.key === "Escape") {
                      setShowNewFolder(false);
                      setNewFolderName("");
                      setNewFolderHidden(false);
                    }
                  }}
                  placeholder="Folder name"
                  className="h-6 min-w-0 flex-1 rounded border border-border bg-background px-2 text-sm text-foreground outline-none focus:border-primary"
                />
                {!isGuest && (
                  <button
                    type="button"
                    onClick={() => setNewFolderHidden((v) => !v)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-xs transition-colors ${
                      newFolderHidden
                        ? "border-amber-500/50 bg-amber-500/10 text-amber-500"
                        : "border-border text-muted-foreground hover:text-foreground"
                    }`}
                    title={newFolderHidden ? "Private folder (only you can see)" : "Public folder"}
                  >
                    <EyeOff className="h-3 w-3" />
                    <span className="hidden sm:inline">Private</span>
                  </button>
                )}
                <button
                  onClick={handleCreateFolder}
                  className="rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  Create
                </button>
                <button
                  onClick={() => {
                    setShowNewFolder(false);
                    setNewFolderName("");
                    setNewFolderHidden(false);
                  }}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <span className="text-xs">Cancel</span>
                </button>
              </div>
            )}

            {loading ? (
              <div className="flex flex-col gap-3 py-8">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-10 animate-pulse rounded-md bg-muted/50"
                  />
                ))}
              </div>
            ) : (
              <FileTable
                files={sortedFiles}
                sortBy={sortBy}
                sortOrder={sortOrder}
                onSort={handleSort}
                onNavigate={handleNavigate}
                onRefresh={handleRefresh}
                isSearching={isSearching}
                isAdmin={isAdmin}
                isGuest={isGuest}
                canWrite={canWrite}
                onContextMenuAction={handleContextMenuAction}
                selectedPaths={selectedPaths}
                onSelectionChange={setSelectedPaths}
                onPreview={setPreviewFile}
                onNewFolder={() => {
                  setShowNewFolder(true);
                  setNewFolderName("");
                  setNewFolderHidden(false);
                }}
                clipboard={clipboard}
                currentPath={currentPath}
                onPaste={handlePaste}
                onFileCopy={handleCopy}
                onFileCut={handleCut}
              />
            )}
          </div>
          </>
          )}
          </div>
        </main>

        {/* Main area context menu (paste outside FileTable) */}
        {mainContextMenu && clipboard && (
          <div
            ref={mainMenuRef}
            className="fixed z-[400] min-w-[160px] rounded-lg border border-border bg-card py-1 shadow-xl"
            style={{ top: mainContextMenu.y, left: mainContextMenu.x }}
          >
            <button
              onClick={(e) => {
                e.stopPropagation();
                setMainContextMenu(null);
                handlePaste(currentPath);
              }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs text-foreground/80 transition-colors hover:bg-accent hover:text-foreground"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              Paste ({clipboard.paths.length} item{clipboard.paths.length > 1 ? "s" : ""})
            </button>
          </div>
        )}
      </div>

      {canWrite && (
        <UploadButton
          ref={uploadRef}
          currentPath={currentPath}
          onUploadComplete={handleUploadComplete}
        />
      )}

      {/* Selection Bar (multi-file actions) */}
      <SelectionBar
        selectedPaths={selectedPaths}
        onClearSelection={handleClearSelection}
        onRefresh={handleRefresh}
        onCopy={canWrite ? handleCopy : undefined}
        onCut={canWrite ? handleCut : undefined}
      />

      {/* File Preview Modal */}
      <FilePreview
        file={previewFile}
        onClose={() => setPreviewFile(null)}
      />

      {/* User Management Side Panel */}
      <UserManagement
        isOpen={showUserManagement}
        onClose={() => setShowUserManagement(false)}
        currentUsername={username}
        currentUserRole={userRole}
        onOpenPermissions={handleOpenPermissions}
      />

      {/* Activity Log Side Panel */}
      <ActivityLog
        open={showActivityLog}
        onClose={() => setShowActivityLog(false)}
      />

      {/* Permission Manager Modal */}
      <PermissionManager
        open={!!permissionTarget}
        onClose={() => setPermissionTarget(null)}
        targetUserId={permissionTarget?.userId}
        targetDirectory={permissionTarget?.directory}
        mode={permissionTarget?.mode}
      />

      {/* Share Dialog */}
      <ShareDialog
        file={shareDialogFile}
        onClose={() => setShareDialogFile(null)}
      />

      {/* Paste Conflict Dialog */}
      {pasteConflict && (
        <PasteConflictDialog
          fileName={pasteConflict.fileName}
          currentIndex={pasteConflict.currentIndex}
          totalCount={pasteConflict.totalCount}
          onOverwrite={handleConflictOverwrite}
          onSkip={handleConflictSkip}
          applyToAll={applyToAll}
          onApplyToAllChange={setApplyToAll}
        />
      )}

      {/* Clipboard indicator */}
      {clipboard && (
        <div className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))] left-4 z-20 md:bottom-6">
          <div className="flex items-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-xs shadow-lg">
            <ClipboardPaste className="h-3.5 w-3.5 text-primary" />
            <span>
              {clipboard.paths.length} item{clipboard.paths.length > 1 ? "s" : ""}{" "}
              {clipboard.mode === "copy" ? "copied" : "cut"}
            </span>
            <button
              onClick={() => setClipboard(null)}
              className="rounded p-0.5 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}

      {/* Drag overlay */}
      {isDragging && canWrite && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-primary p-12">
            <Upload className="h-12 w-12 text-primary" />
            <p className="text-lg font-medium">Drop files to upload</p>
            <p className="text-sm text-muted-foreground">
              to {currentPath || "/"}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
