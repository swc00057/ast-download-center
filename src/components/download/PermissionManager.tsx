"use client";

import { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  FolderLock,
  Folder,
  Loader2,
  Plus,
  Trash2,
  ChevronRight,
  ChevronDown,
  User,
} from "lucide-react";
import type { UserRole } from "@/lib/auth";
import { toast } from "sonner";

interface UserInfo {
  id: number;
  username: string;
  role: UserRole;
}

interface BackendPermission {
  path: string;
  allowedUsers: number[];
  allowedRoles: UserRole[];
}

interface PermissionManagerProps {
  open: boolean;
  onClose: () => void;
  /** Pre-select a user (from user management) */
  targetUserId?: number;
  /** Pre-select a directory (from context menu) */
  targetDirectory?: string;
  mode?: "user" | "directory";
}

export function PermissionManager({
  open,
  onClose,
  targetUserId,
  targetDirectory,
  mode = "user",
}: PermissionManagerProps) {
  const [guestUsers, setGuestUsers] = useState<UserInfo[]>([]);
  const [permissions, setPermissions] = useState<BackendPermission[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // For "user" mode: pick a directory to add
  const [directoryInput, setDirectoryInput] = useState("");
  const [showDirectoryPicker, setShowDirectoryPicker] = useState(false);

  // For "directory" mode: pick a user to add
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [permRes, userRes] = await Promise.all([
        fetch("/api/permissions"),
        fetch("/api/auth/users"),
      ]);
      if (permRes.ok) {
        const permData = await permRes.json();
        setPermissions(permData.permissions || []);
      }
      if (userRes.ok) {
        const userData = await userRes.json();
        setGuestUsers(
          (userData.users || []).filter((u: UserInfo) => u.role === "guest")
        );
      }
    } catch {
      setError("Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      fetchData();
      setDirectoryInput("");
      setSelectedUserId(null);
    }
  }, [open, fetchData]);

  // === User mode: show directories assigned to a specific guest ===
  const userPermissions = targetUserId
    ? permissions.filter((p) => p.allowedUsers.includes(targetUserId))
    : [];

  const handleAddDirectoryForUser = useCallback(async () => {
    if (!targetUserId || !directoryInput.trim()) return;
    setSaving(true);
    try {
      const dirPath = directoryInput.trim();
      const existing = permissions.find((p) => p.path === dirPath);

      if (existing) {
        // Update: add user to existing permission
        if (existing.allowedUsers.includes(targetUserId)) {
          setSaving(false);
          return; // Already has access
        }
        const res = await fetch("/api/permissions", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            path: dirPath,
            allowedUsers: [...existing.allowedUsers, targetUserId],
          }),
        });
        if (!res.ok) {
          const data = await res.json();
          toast.error(data.error || "Failed to add permission");
          setSaving(false);
          return;
        }
      } else {
        // Create new permission
        const res = await fetch("/api/permissions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            path: dirPath,
            allowedUsers: [targetUserId],
            allowedRoles: [],
          }),
        });
        if (!res.ok) {
          const data = await res.json();
          toast.error(data.error || "Failed to add permission");
          setSaving(false);
          return;
        }
      }
      setDirectoryInput("");
      fetchData();
    } catch {
      toast.error("Failed to add permission");
    } finally {
      setSaving(false);
    }
  }, [targetUserId, directoryInput, permissions, fetchData]);

  const handleRemoveDirectoryForUser = useCallback(
    async (dirPath: string) => {
      if (!targetUserId) return;
      const existing = permissions.find((p) => p.path === dirPath);
      if (!existing) return;

      const updatedUsers = existing.allowedUsers.filter(
        (id) => id !== targetUserId
      );

      try {
        if (updatedUsers.length === 0 && existing.allowedRoles.length === 0) {
          // No more users or roles -> delete the permission entirely
          await fetch(`/api/permissions?path=${encodeURIComponent(dirPath)}`, {
            method: "DELETE",
          });
        } else {
          // Update with user removed
          await fetch("/api/permissions", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              path: dirPath,
              allowedUsers: updatedUsers,
            }),
          });
        }
        fetchData();
      } catch {
        toast.error("Failed to remove permission");
      }
    },
    [targetUserId, permissions, fetchData]
  );

  // === Directory mode: show users assigned to a specific directory ===
  const dirPermission = targetDirectory
    ? permissions.find((p) => p.path === targetDirectory)
    : null;

  const assignedUserIds = dirPermission?.allowedUsers || [];
  const assignedUsers = guestUsers.filter((u) =>
    assignedUserIds.includes(u.id)
  );
  const unassignedUsers = guestUsers.filter(
    (u) => !assignedUserIds.includes(u.id)
  );

  const handleAddUserForDirectory = useCallback(async () => {
    if (!targetDirectory || !selectedUserId) return;
    setSaving(true);
    try {
      const existing = permissions.find((p) => p.path === targetDirectory);
      if (existing) {
        const res = await fetch("/api/permissions", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            path: targetDirectory,
            allowedUsers: [...existing.allowedUsers, selectedUserId],
          }),
        });
        if (!res.ok) {
          const data = await res.json();
          toast.error(data.error || "Failed to add user");
          setSaving(false);
          return;
        }
      } else {
        const res = await fetch("/api/permissions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            path: targetDirectory,
            allowedUsers: [selectedUserId],
            allowedRoles: [],
          }),
        });
        if (!res.ok) {
          const data = await res.json();
          toast.error(data.error || "Failed to add user");
          setSaving(false);
          return;
        }
      }
      setSelectedUserId(null);
      fetchData();
    } catch {
      toast.error("Failed to add user");
    } finally {
      setSaving(false);
    }
  }, [targetDirectory, selectedUserId, permissions, fetchData]);

  const handleRemoveUserFromDirectory = useCallback(
    async (userId: number) => {
      if (!targetDirectory) return;
      const existing = permissions.find((p) => p.path === targetDirectory);
      if (!existing) return;

      const updatedUsers = existing.allowedUsers.filter((id) => id !== userId);

      try {
        if (updatedUsers.length === 0 && existing.allowedRoles.length === 0) {
          await fetch(
            `/api/permissions?path=${encodeURIComponent(targetDirectory)}`,
            { method: "DELETE" }
          );
        } else {
          await fetch("/api/permissions", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              path: targetDirectory,
              allowedUsers: updatedUsers,
            }),
          });
        }
        fetchData();
      } catch {
        toast.error("Failed to remove user");
      }
    },
    [targetDirectory, permissions, fetchData]
  );

  const targetUser = targetUserId
    ? guestUsers.find((u) => u.id === targetUserId)
    : null;

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-lg rounded-xl border border-border bg-background p-6 shadow-2xl"
          >
            {/* Header */}
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderLock className="h-5 w-5 text-primary" />
                <h2 className="text-lg font-bold">
                  {mode === "user"
                    ? `Permissions: ${targetUser?.username || "Guest"}`
                    : `Share: ${targetDirectory || "/"}`}
                </h2>
              </div>
              <button
                onClick={onClose}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : error ? (
              <div className="py-12 text-center text-sm text-red-500">
                {error}
                <button
                  onClick={fetchData}
                  className="ml-2 text-primary underline"
                >
                  Retry
                </button>
              </div>
            ) : mode === "user" ? (
              /* === User Mode === */
              <>
                {/* Add directory form */}
                <div className="mb-4 flex flex-col gap-2 rounded-lg border border-border bg-accent/20 p-3">
                  <label className="text-xs font-medium text-muted-foreground">
                    Add directory access
                  </label>
                  <div className="flex gap-2">
                    <div className="flex flex-1 gap-1">
                      <input
                        type="text"
                        value={directoryInput}
                        onChange={(e) => setDirectoryInput(e.target.value)}
                        placeholder="/path/to/directory"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleAddDirectoryForUser();
                        }}
                        className="w-full min-w-0 rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none transition-colors focus:border-primary"
                      />
                      <button
                        onClick={() =>
                          setShowDirectoryPicker(!showDirectoryPicker)
                        }
                        className="shrink-0 rounded-md border border-border p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                        title="Browse directories"
                      >
                        <Folder className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <button
                      onClick={handleAddDirectoryForUser}
                      disabled={saving || !directoryInput.trim()}
                      className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
                    >
                      {saving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                      Add
                    </button>
                  </div>
                  {showDirectoryPicker && (
                    <DirectoryPicker
                      onSelect={(dir) => {
                        setDirectoryInput(dir);
                        setShowDirectoryPicker(false);
                      }}
                    />
                  )}
                </div>

                {/* Assigned directories */}
                <div className="max-h-64 overflow-y-auto">
                  {userPermissions.length === 0 ? (
                    <div className="py-8 text-center text-sm text-muted-foreground">
                      No directories assigned
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      {userPermissions.map((perm) => (
                        <div
                          key={perm.path}
                          className="flex items-center justify-between rounded-md border border-border px-3 py-2"
                        >
                          <div className="flex items-center gap-2">
                            <Folder className="h-3.5 w-3.5 text-amber-500" />
                            <span className="text-sm">{perm.path}</span>
                          </div>
                          <button
                            onClick={() =>
                              handleRemoveDirectoryForUser(perm.path)
                            }
                            className="rounded p-1 text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-red-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              /* === Directory Mode === */
              <>
                {/* Add user form */}
                <div className="mb-4 flex flex-col gap-2 rounded-lg border border-border bg-accent/20 p-3">
                  <label className="text-xs font-medium text-muted-foreground">
                    Grant guest user access
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={selectedUserId ?? ""}
                      onChange={(e) =>
                        setSelectedUserId(
                          e.target.value ? Number(e.target.value) : null
                        )
                      }
                      className="flex-1 rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none transition-colors focus:border-primary"
                    >
                      <option value="">Select guest user...</option>
                      {unassignedUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.username}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={handleAddUserForDirectory}
                      disabled={saving || !selectedUserId}
                      className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
                    >
                      {saving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                      Add
                    </button>
                  </div>
                </div>

                {/* Assigned users */}
                <div className="max-h-64 overflow-y-auto">
                  {assignedUsers.length === 0 ? (
                    <div className="py-8 text-center text-sm text-muted-foreground">
                      No guest users have access
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      {assignedUsers.map((u) => (
                        <div
                          key={u.id}
                          className="flex items-center justify-between rounded-md border border-border px-3 py-2"
                        >
                          <div className="flex items-center gap-2">
                            <User className="h-3.5 w-3.5 text-muted-foreground" />
                            <span className="text-sm">{u.username}</span>
                          </div>
                          <button
                            onClick={() =>
                              handleRemoveUserFromDirectory(u.id)
                            }
                            className="rounded p-1 text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-red-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Footer */}
            <div className="mt-4 flex justify-end">
              <button
                onClick={onClose}
                className="rounded-md border border-border px-4 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                Close
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

// === Directory Picker (tree browser) ===

interface DirNode {
  name: string;
  path: string;
  children?: DirNode[];
}

function DirectoryPicker({ onSelect }: { onSelect: (dir: string) => void }) {
  const [dirs, setDirs] = useState<DirNode[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/files?path=");
        if (!res.ok) return;
        const data = await res.json();
        const folders = (data.files || [])
          .filter((f: { isDirectory: boolean }) => f.isDirectory)
          .map((f: { name: string; path: string }) => ({
            name: f.name,
            path: f.path,
          }));
        setDirs(folders);
      } catch {
        // silent
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const loadChildren = useCallback(async (parentPath: string) => {
    try {
      const res = await fetch(
        `/api/files?path=${encodeURIComponent(parentPath)}`
      );
      if (!res.ok) return [];
      const data = await res.json();
      return (data.files || [])
        .filter((f: { isDirectory: boolean }) => f.isDirectory)
        .map((f: { name: string; path: string }) => ({
          name: f.name,
          path: f.path,
        }));
    } catch {
      return [];
    }
  }, []);

  const toggleExpand = useCallback(
    async (dir: DirNode) => {
      const newExpanded = new Set(expanded);
      if (newExpanded.has(dir.path)) {
        newExpanded.delete(dir.path);
      } else {
        newExpanded.add(dir.path);
        if (!dir.children) {
          const children = await loadChildren(dir.path);
          setDirs((prev) => updateDirChildren(prev, dir.path, children));
        }
      }
      setExpanded(newExpanded);
    },
    [expanded, loadChildren]
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-md border border-border py-4">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="max-h-48 overflow-y-auto rounded-md border border-border bg-background p-2">
      <button
        onClick={() => onSelect("/")}
        className="mb-1 flex w-full items-center gap-1.5 rounded px-2 py-1 text-left text-xs transition-colors hover:bg-accent"
      >
        <Folder className="h-3.5 w-3.5 text-amber-500" />
        / (root)
      </button>
      {dirs.map((dir) => (
        <DirTreeNode
          key={dir.path}
          node={dir}
          depth={0}
          expanded={expanded}
          onToggle={toggleExpand}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

function DirTreeNode({
  node,
  depth,
  expanded,
  onToggle,
  onSelect,
}: {
  node: DirNode;
  depth: number;
  expanded: Set<string>;
  onToggle: (node: DirNode) => void;
  onSelect: (path: string) => void;
}) {
  const isExpanded = expanded.has(node.path);
  return (
    <div>
      <div
        className="flex items-center gap-1 rounded px-2 py-1 text-xs transition-colors hover:bg-accent"
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
      >
        <button
          onClick={() => onToggle(node)}
          className="shrink-0 text-muted-foreground"
        >
          {isExpanded ? (
            <ChevronDown className="h-3 w-3" />
          ) : (
            <ChevronRight className="h-3 w-3" />
          )}
        </button>
        <button
          onClick={() => onSelect(node.path)}
          className="flex items-center gap-1.5 truncate"
        >
          <Folder className="h-3.5 w-3.5 shrink-0 text-amber-500" />
          {node.name}
        </button>
      </div>
      {isExpanded &&
        node.children?.map((child) => (
          <DirTreeNode
            key={child.path}
            node={child}
            depth={depth + 1}
            expanded={expanded}
            onToggle={onToggle}
            onSelect={onSelect}
          />
        ))}
    </div>
  );
}

function updateDirChildren(
  dirs: DirNode[],
  targetPath: string,
  children: DirNode[]
): DirNode[] {
  return dirs.map((dir) => {
    if (dir.path === targetPath) {
      return { ...dir, children };
    }
    if (dir.children) {
      return {
        ...dir,
        children: updateDirChildren(dir.children, targetPath, children),
      };
    }
    return dir;
  });
}
