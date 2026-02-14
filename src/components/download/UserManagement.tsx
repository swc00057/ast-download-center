"use client";

import { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Users,
  Shield,
  ShieldCheck,
  ShieldAlert,
  Trash2,
  Loader2,
  UserPlus,
  Eye,
  EyeOff,
  ChevronDown,
  FolderLock,
} from "lucide-react";
import type { UserRole } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { toast } from "sonner";

interface UserInfo {
  id: number;
  username: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

interface PermissionEntry {
  path: string;
  allowedUsers: number[];
  allowedRoles: UserRole[];
}

interface UserManagementProps {
  isOpen: boolean;
  onClose: () => void;
  currentUsername: string;
  currentUserRole?: string;
  onOpenPermissions?: (userId: number) => void;
}

const roleLabels: Record<UserRole, string> = {
  admin: "Admin",
  user: "User",
  guest: "Guest",
};

const roleIcons: Record<UserRole, typeof Shield> = {
  admin: ShieldCheck,
  user: Shield,
  guest: ShieldAlert,
};

const roleColors: Record<UserRole, string> = {
  admin: "text-purple-500",
  user: "text-blue-500",
  guest: "text-muted-foreground",
};

const roleBgColors: Record<UserRole, string> = {
  admin: "bg-purple-500/10",
  user: "bg-blue-500/10",
  guest: "bg-muted",
};

const roleBadgeColors: Record<UserRole, string> = {
  admin: "bg-purple-500/10 text-purple-500",
  user: "bg-blue-500/10 text-blue-500",
  guest: "bg-muted text-muted-foreground",
};

export function UserManagement({ isOpen, onClose, currentUsername, currentUserRole = "user", onOpenPermissions }: UserManagementProps) {
  const isCurrentAdmin = currentUserRole === "admin";
  const [users, setUsers] = useState<UserInfo[]>([]);
  const [permissions, setPermissions] = useState<PermissionEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showAddUser, setShowAddUser] = useState(false);
  const [changingRole, setChangingRole] = useState<number | null>(null);
  const [deletingUser, setDeletingUser] = useState<UserInfo | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/users");
      if (!res.ok) throw new Error("Failed to fetch users");
      const data = await res.json();
      setUsers(data.users || []);
    } catch {
      setError("Failed to load users");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchPermissions = useCallback(async () => {
    try {
      const res = await fetch("/api/permissions");
      if (!res.ok) return;
      const data = await res.json();
      setPermissions(data.permissions || []);
    } catch {
      // silent - permissions info is supplementary
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchUsers();
      fetchPermissions();
    }
  }, [isOpen, fetchUsers, fetchPermissions]);

  const getGuestDirCount = useCallback(
    (userId: number): number => {
      return permissions.filter((p) => p.allowedUsers.includes(userId)).length;
    },
    [permissions]
  );

  const handleRoleChange = useCallback(
    async (userId: number, newRole: UserRole) => {
      setChangingRole(userId);
      try {
        const res = await fetch(`/api/auth/users/${userId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: newRole }),
        });
        if (!res.ok) {
          const data = await res.json();
          toast.error(data.error || "Failed to change role");
          return;
        }
        toast.success("Role updated");
        setUsers((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u))
        );
      } catch {
        toast.error("Failed to change role");
      } finally {
        setChangingRole(null);
      }
    },
    []
  );

  const handleDelete = useCallback(
    async (user: UserInfo) => {
      setDeletingUser(null);
      try {
        const res = await fetch(`/api/auth/users/${user.id}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          const data = await res.json();
          toast.error(data.error || "Failed to delete user");
          return;
        }
        toast.success(`User "${user.username}" deleted`);
        setUsers((prev) => prev.filter((u) => u.id !== user.id));
      } catch {
        toast.error("Failed to delete user");
      }
    },
    []
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-background/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col border-l border-border bg-background shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                <h2 className="text-base font-semibold">User Management</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowAddUser(true)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Add User
                </button>
                <button
                  onClick={onClose}
                  className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* User List */}
            <div className="flex-1 overflow-y-auto px-4 py-3">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : error ? (
                <div className="py-12 text-center text-sm text-red-500">
                  {error}
                  <button
                    onClick={fetchUsers}
                    className="ml-2 text-primary underline"
                  >
                    Retry
                  </button>
                </div>
              ) : users.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  No users found
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {users.map((user) => {
                    const RoleIcon = roleIcons[user.role];
                    const isSelf = user.username === currentUsername;
                    const dirCount = user.role === "guest" ? getGuestDirCount(user.id) : 0;
                    return (
                      <div
                        key={user.id}
                        className="flex items-center justify-between rounded-lg border border-border p-3 transition-colors hover:bg-accent/30"
                      >
                        <div className="flex items-center gap-3">
                          <div className={`rounded-full p-1.5 ${roleBgColors[user.role]}`}>
                            <RoleIcon className={`h-4 w-4 ${roleColors[user.role]}`} />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium">{user.username}</span>
                              {isSelf && (
                                <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                                  You
                                </span>
                              )}
                              <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${roleBadgeColors[user.role]}`}>
                                {roleLabels[user.role]}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-muted-foreground">
                                {formatDate(user.createdAt)}
                              </span>
                              {user.role === "guest" && (
                                <button
                                  onClick={() => onOpenPermissions?.(user.id)}
                                  className="inline-flex items-center gap-1 text-xs text-cyan-500 transition-colors hover:text-cyan-400"
                                  title="Manage directory permissions"
                                >
                                  <FolderLock className="h-3 w-3" />
                                  {dirCount} dir{dirCount !== 1 ? "s" : ""}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {!isSelf && (isCurrentAdmin || user.role !== "admin") && (
                          <div className="flex items-center gap-1.5">
                            <RoleDropdown
                              currentRole={user.role}
                              loading={changingRole === user.id}
                              onChange={(role) => handleRoleChange(user.id, role)}
                              excludeAdmin={!isCurrentAdmin}
                            />
                            <button
                              onClick={() => setDeletingUser(user)}
                              title="Delete user"
                              className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-red-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.aside>

          {/* Add User Modal */}
          {showAddUser && (
            <AddUserInlineModal
              onClose={() => setShowAddUser(false)}
              onCreated={fetchUsers}
              excludeAdmin={!isCurrentAdmin}
            />
          )}

          {/* Delete Confirmation */}
          {deletingUser && (
            <DeleteUserConfirm
              user={deletingUser}
              onConfirm={() => handleDelete(deletingUser)}
              onCancel={() => setDeletingUser(null)}
            />
          )}
        </>
      )}
    </AnimatePresence>
  );
}

function RoleDropdown({
  currentRole,
  loading,
  onChange,
  excludeAdmin = false,
}: {
  currentRole: UserRole;
  loading: boolean;
  onChange: (role: UserRole) => void;
  excludeAdmin?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const roles: UserRole[] = excludeAdmin
    ? ["user", "guest"]
    : ["admin", "user", "guest"];

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        disabled={loading}
        className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs transition-colors hover:bg-accent disabled:opacity-50"
      >
        {loading ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : (
          <>
            {roleLabels[currentRole]}
            <ChevronDown className="h-3 w-3" />
          </>
        )}
      </button>
      {open && (
        <>
          <div
            className="fixed inset-0 z-[60]"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 top-full z-[61] mt-1 w-28 rounded-lg border border-border bg-card py-1 shadow-xl">
            {roles.map((role) => (
              <button
                key={role}
                onClick={() => {
                  setOpen(false);
                  if (role !== currentRole) onChange(role);
                }}
                className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs transition-colors hover:bg-accent ${
                  role === currentRole ? "font-medium text-primary" : ""
                }`}
              >
                {roleLabels[role]}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function AddUserInlineModal({
  onClose,
  onCreated,
  excludeAdmin = false,
}: {
  onClose: () => void;
  onCreated: () => void;
  excludeAdmin?: boolean;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("user");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!username.trim() || !password) return;

      setLoading(true);
      setError("");
      setSuccess("");

      try {
        const res = await fetch("/api/auth/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: username.trim(),
            password,
            role,
          }),
        });

        const data = await res.json();

        if (!res.ok) {
          setError(data.error || "Failed to create user");
          return;
        }

        setSuccess(`User "${data.user.username}" created`);
        setUsername("");
        setPassword("");
        setRole("user");
        onCreated();
      } catch {
        setError("Network error. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [username, password, role, onCreated]
  );

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-sm rounded-xl border border-border bg-background p-6 shadow-2xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold">Add User</h2>
          </div>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label htmlFor="mgmt-username" className="mb-1.5 block text-sm font-medium">
              Username
            </label>
            <input
              id="mgmt-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoFocus
              disabled={loading}
              placeholder="min 2 characters"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary disabled:opacity-50"
            />
          </div>

          <div>
            <label htmlFor="mgmt-password" className="mb-1.5 block text-sm font-medium">
              Password
            </label>
            <div className="relative">
              <input
                id="mgmt-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                placeholder="min 4 characters"
                className="w-full rounded-md border border-border bg-background px-3 py-2 pr-10 text-sm outline-none transition-colors focus:border-primary disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="mgmt-role" className="mb-1.5 block text-sm font-medium">
              Role
            </label>
            <select
              id="mgmt-role"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              disabled={loading}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary disabled:opacity-50"
            >
              <option value="user">User</option>
              <option value="guest">Guest</option>
              {!excludeAdmin && <option value="admin">Admin</option>}
            </select>
          </div>

          {error && <p className="text-sm text-red-500">{error}</p>}
          {success && <p className="text-sm text-green-500">{success}</p>}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={loading || !username.trim() || !password || username.trim().length < 2 || password.length < 4}
              className="flex flex-1 items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create User"
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-border px-4 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              Close
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

function DeleteUserConfirm({
  user,
  onConfirm,
  onCancel,
}: {
  user: UserInfo;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-lg border border-border bg-card p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-base font-semibold text-foreground">Delete User</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Are you sure you want to delete user{" "}
          <span className="font-medium text-foreground">{user.username}</span>?
          This action cannot be undone.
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
