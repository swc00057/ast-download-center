"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Activity,
  Loader2,
  Filter,
  Download,
  Upload,
  Trash2,
  UserPlus,
  KeyRound,
  FolderPlus,
  Pencil,
  LogIn,
  LogOut,
  Shield,
  FolderLock,
  ChevronDown,
} from "lucide-react";

interface ActivityEntry {
  id: string;
  timestamp: string;
  action: string;
  username: string;
  details: string | Record<string, string | number | boolean>;
  ip?: string;
}

interface ActivityLogProps {
  open: boolean;
  onClose: () => void;
}

const actionIcons: Record<string, typeof Activity> = {
  login: LogIn,
  logout: LogOut,
  download: Download,
  upload: Upload,
  delete: Trash2,
  rename: Pencil,
  mkdir: FolderPlus,
  share: FolderLock,
  user_create: UserPlus,
  user_delete: Trash2,
  user_role_change: Shield,
  permission_change: FolderLock,
};

const actionColors: Record<string, string> = {
  login: "text-green-500 bg-green-500/10",
  logout: "text-muted-foreground bg-muted",
  download: "text-blue-500 bg-blue-500/10",
  upload: "text-purple-500 bg-purple-500/10",
  delete: "text-red-500 bg-red-500/10",
  rename: "text-amber-500 bg-amber-500/10",
  mkdir: "text-amber-500 bg-amber-500/10",
  share: "text-cyan-500 bg-cyan-500/10",
  user_create: "text-green-500 bg-green-500/10",
  user_delete: "text-red-500 bg-red-500/10",
  user_role_change: "text-indigo-500 bg-indigo-500/10",
  permission_change: "text-cyan-500 bg-cyan-500/10",
};

const actionLabels: Record<string, string> = {
  login: "Logged in",
  logout: "Logged out",
  download: "Downloaded",
  upload: "Uploaded",
  delete: "Deleted",
  rename: "Renamed",
  mkdir: "Created folder",
  share: "Shared",
  user_create: "Created user",
  user_delete: "Deleted user",
  user_role_change: "Changed role",
  permission_change: "Changed permission",
};

const filterOptions = [
  { value: "all", label: "All Actions" },
  { value: "login", label: "Login" },
  { value: "logout", label: "Logout" },
  { value: "download", label: "Download" },
  { value: "upload", label: "Upload" },
  { value: "delete", label: "Delete" },
  { value: "rename", label: "Rename" },
  { value: "mkdir", label: "Create Folder" },
  { value: "user_create", label: "Create User" },
  { value: "user_role_change", label: "Change Role" },
];

function formatTimestamp(ts: string): string {
  const date = new Date(ts);
  const now = new Date();
  const diff = now.getTime() - date.getTime();

  if (diff < 60 * 1000) return "just now";
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 24 * 60 * 60 * 1000) return `${Math.floor(diff / 3600000)}h ago`;

  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const h = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${d} ${h}:${min}`;
}

export function ActivityLog({ open, onClose }: ActivityLogProps) {
  const [entries, setEntries] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [showFilter, setShowFilter] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const pageRef = useRef(1);
  const scrollRef = useRef<HTMLDivElement>(null);

  const fetchLogs = useCallback(async (page: number, actionFilter: string, append = false) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), limit: "50" });
      if (actionFilter !== "all") params.set("action", actionFilter);

      const res = await fetch(`/api/activity?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch logs");
      const data = await res.json();
      const newEntries: ActivityEntry[] = data.entries || [];

      if (append) {
        setEntries((prev) => [...prev, ...newEntries]);
      } else {
        setEntries(newEntries);
      }
      setHasMore(newEntries.length === 50);
    } catch {
      setError("Failed to load activity logs");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      pageRef.current = 1;
      fetchLogs(1, filter);
    }
  }, [open, filter, fetchLogs]);

  const loadMore = useCallback(() => {
    if (loading || !hasMore) return;
    pageRef.current++;
    fetchLogs(pageRef.current, filter, true);
  }, [loading, hasMore, filter, fetchLogs]);

  // Infinite scroll
  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 100) {
      loadMore();
    }
  }, [loadMore]);

  return (
    <AnimatePresence>
      {open && (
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
                <Activity className="h-5 w-5 text-primary" />
                <h2 className="text-base font-semibold">Activity Log</h2>
              </div>
              <div className="flex items-center gap-2">
                {/* Filter */}
                <div className="relative">
                  <button
                    onClick={() => setShowFilter(!showFilter)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs transition-colors hover:bg-accent"
                  >
                    <Filter className="h-3.5 w-3.5" />
                    {filterOptions.find((f) => f.value === filter)?.label ?? "All"}
                    <ChevronDown className="h-3 w-3" />
                  </button>
                  {showFilter && (
                    <>
                      <div
                        className="fixed inset-0 z-[60]"
                        onClick={() => setShowFilter(false)}
                      />
                      <div className="absolute right-0 top-full z-[61] mt-1 w-40 rounded-lg border border-border bg-card py-1 shadow-xl">
                        {filterOptions.map((opt) => (
                          <button
                            key={opt.value}
                            onClick={() => {
                              setFilter(opt.value);
                              setShowFilter(false);
                            }}
                            className={`flex w-full items-center px-3 py-1.5 text-left text-xs transition-colors hover:bg-accent ${
                              filter === opt.value ? "font-medium text-primary" : ""
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
                <button
                  onClick={onClose}
                  className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Timeline */}
            <div
              ref={scrollRef}
              onScroll={handleScroll}
              className="flex-1 overflow-y-auto px-4 py-3"
            >
              {loading && entries.length === 0 ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : error ? (
                <div className="py-12 text-center text-sm text-red-500">
                  {error}
                  <button
                    onClick={() => fetchLogs(1, filter)}
                    className="ml-2 text-primary underline"
                  >
                    Retry
                  </button>
                </div>
              ) : entries.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  No activity recorded yet
                </div>
              ) : (
                <div className="relative">
                  {/* Timeline line */}
                  <div className="absolute left-[15px] top-0 h-full w-px bg-border" />

                  <div className="flex flex-col gap-1">
                    {entries.map((entry) => {
                      const Icon = actionIcons[entry.action] || Activity;
                      const colorClass = actionColors[entry.action] || "text-muted-foreground bg-muted";
                      const [iconColor, bgColor] = colorClass.split(" ");
                      const label = actionLabels[entry.action] || entry.action;

                      return (
                        <div key={entry.id} className="relative flex gap-3 py-2">
                          <div className={`z-10 flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full ${bgColor}`}>
                            <Icon className={`h-3.5 w-3.5 ${iconColor}`} />
                          </div>
                          <div className="min-w-0 flex-1 pt-0.5">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-medium">{entry.username}</span>
                              <span className="text-xs text-muted-foreground">{label}</span>
                            </div>
                            {entry.details && (
                              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                {typeof entry.details === "string"
                                  ? entry.details
                                  : Object.entries(entry.details)
                                      .map(([k, v]) => `${k}: ${v}`)
                                      .join(", ")}
                              </p>
                            )}
                            <span className="text-[10px] text-muted-foreground/60">
                              {formatTimestamp(entry.timestamp)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {loading && (
                    <div className="flex items-center justify-center py-4">
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                    </div>
                  )}

                  {!hasMore && entries.length > 0 && (
                    <div className="py-4 text-center text-xs text-muted-foreground">
                      End of activity log
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
