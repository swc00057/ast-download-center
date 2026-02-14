"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { TextAnimate } from "@/components/ui/text-animate";
import { SearchBar } from "./SearchBar";
import { StatsCards } from "./StatsCards";
import { LogOut, User, Users, KeyRound, Eye, EyeOff, Loader2, X, Activity, Menu, MoreVertical, Moon, Sun, Monitor } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  totalFiles: number;
  totalFolders: number;
  totalSize: number;
  username?: string;
  userRole?: string;
  isAdmin?: boolean;
  onLogout?: () => void;
  onOpenUserManagement?: () => void;
  onOpenActivityLog?: () => void;
  onToggleSidebar?: () => void;
}

export function Header({
  searchQuery,
  onSearchChange,
  totalFiles,
  totalFolders,
  totalSize,
  username,
  userRole,
  isAdmin,
  onLogout,
  onOpenUserManagement,
  onOpenActivityLog,
  onToggleSidebar,
}: HeaderProps) {
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const { theme, setTheme } = useTheme();

  const cycleTheme = () => {
    const next = theme === "dark" ? "light" : theme === "light" ? "system" : "dark";
    setTheme(next);
  };

  const ThemeIcon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
  const themeLabel = theme === "dark" ? "Dark" : theme === "light" ? "Light" : "System";

  // Close mobile menu on any tap outside (fixes iOS Safari + backdrop-filter stacking context)
  useEffect(() => {
    if (!showMobileMenu) return;
    const handler = (e: MouseEvent | TouchEvent) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target as Node)) {
        setShowMobileMenu(false);
      }
    };
    document.addEventListener("touchstart", handler);
    document.addEventListener("mousedown", handler);
    return () => {
      document.removeEventListener("touchstart", handler);
      document.removeEventListener("mousedown", handler);
    };
  }, [showMobileMenu]);

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-sm">
        {/* Desktop layout (md+): single row */}
        <div className="hidden h-14 items-center md:flex">
          {/* Left zone — matches sidebar width */}
          <div className="flex h-full w-60 shrink-0 items-center border-r border-border px-5">
            <TextAnimate
              as="h1"
              animation="blurIn"
              by="word"
              once
              className="shrink-0 text-lg font-bold tracking-tight"
            >
              AST Download Center
            </TextAnimate>
          </div>

          {/* Right zone — matches main content area */}
          <div className="flex-1">
            <div className="mx-auto flex max-w-6xl items-center gap-4 px-6">
              <SearchBar value={searchQuery} onChange={onSearchChange} />

              <div className="shrink-0">
                <StatsCards
                  totalFiles={totalFiles}
                  totalFolders={totalFolders}
                  totalSize={totalSize}
                />
              </div>

              {username && (
                <div className="flex shrink-0 items-center gap-2">
                  {(isAdmin || userRole === "user") && (
                    <button
                      onClick={onOpenUserManagement}
                      title="User Management"
                      className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                    >
                      <Users className="h-3.5 w-3.5" />
                      <span className="hidden lg:inline">Users</span>
                    </button>
                  )}
                  {isAdmin && (
                    <button
                      onClick={onOpenActivityLog}
                      title="Activity Log"
                      className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                    >
                      <Activity className="h-3.5 w-3.5" />
                      <span className="hidden lg:inline">Activity</span>
                    </button>
                  )}
                  <button
                    onClick={() => setShowChangePassword(true)}
                    title="Change password"
                    className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span className="hidden lg:inline">Password</span>
                  </button>
                  <button
                    onClick={cycleTheme}
                    title={`Theme: ${themeLabel}`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  >
                    <ThemeIcon className="h-3.5 w-3.5" />
                    <span className="hidden lg:inline">{themeLabel}</span>
                  </button>
                  <span className="hidden items-center gap-1.5 text-sm text-muted-foreground lg:flex">
                    <User className="h-3.5 w-3.5" />
                    {username}
                  </span>
                  {onLogout && (
                    <button
                      onClick={onLogout}
                      title="Sign out"
                      className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span className="hidden lg:inline">Logout</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile layout (< md): two rows */}
        <div className="md:hidden">
          {/* Row 1: hamburger + title + more menu + logout */}
          <div className="flex h-12 items-center gap-2 px-4">
            <button
              onClick={onToggleSidebar}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              title="Toggle sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="shrink-0 text-lg font-bold tracking-tight">AST</span>
            <div className="flex-1" />
            {username && (
              <div className="flex items-center gap-1">
                <span className="text-xs text-muted-foreground">{username}</span>
                {/* More menu button (mobile only) */}
                <div className="relative" ref={mobileMenuRef}>
                  <button
                    onClick={() => setShowMobileMenu((v) => !v)}
                    className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                    title="More options"
                  >
                    <MoreVertical className="h-5 w-5" />
                  </button>
                  {showMobileMenu && (
                    <div className="absolute right-0 top-full z-50 mt-1 min-w-[180px] rounded-lg border border-border bg-card py-1 shadow-xl">
                      {(isAdmin || userRole === "user") && (
                        <button
                          onClick={() => { setShowMobileMenu(false); onOpenUserManagement?.(); }}
                          className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-foreground/80 transition-colors hover:bg-accent hover:text-foreground"
                        >
                          <Users className="h-4 w-4" />
                          Users
                        </button>
                      )}
                      {isAdmin && (
                        <button
                          onClick={() => { setShowMobileMenu(false); onOpenActivityLog?.(); }}
                          className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-foreground/80 transition-colors hover:bg-accent hover:text-foreground"
                        >
                          <Activity className="h-4 w-4" />
                          Activity Log
                        </button>
                      )}
                      <button
                        onClick={() => { setShowMobileMenu(false); setShowChangePassword(true); }}
                        className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-foreground/80 transition-colors hover:bg-accent hover:text-foreground"
                      >
                        <KeyRound className="h-4 w-4" />
                        Change Password
                      </button>
                      <div className="my-0.5 border-t border-border" />
                      <button
                        onClick={() => { setShowMobileMenu(false); cycleTheme(); }}
                        className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-foreground/80 transition-colors hover:bg-accent hover:text-foreground"
                      >
                        <ThemeIcon className="h-4 w-4" />
                        Theme: {themeLabel}
                      </button>
                    </div>
                  )}
                </div>
                {onLogout && (
                  <button
                    onClick={onLogout}
                    title="Sign out"
                    className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  >
                    <LogOut className="h-5 w-5" />
                  </button>
                )}
              </div>
            )}
          </div>
          {/* Row 2: search bar full width */}
          <div className="px-4 pb-2">
            <SearchBar value={searchQuery} onChange={onSearchChange} />
          </div>
        </div>
      </header>

      {showChangePassword && (
        <ChangePasswordModal onClose={() => setShowChangePassword(false)} />
      )}
    </>
  );
}

function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!currentPassword || !newPassword) return;

      setLoading(true);
      setError("");
      setSuccess("");

      try {
        const res = await fetch("/api/auth/password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ currentPassword, newPassword }),
        });

        const data = await res.json();

        if (!res.ok) {
          setError(data.error || "Failed to change password");
          return;
        }

        setSuccess("Password changed successfully");
        setCurrentPassword("");
        setNewPassword("");
      } catch {
        setError("Network error. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [currentPassword, newPassword]
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-xl border border-border bg-background p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold">Change Password</h2>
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
            <label htmlFor="current-password" className="mb-1.5 block text-sm font-medium">
              Current Password
            </label>
            <div className="relative">
              <input
                id="current-password"
                type={showCurrent ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoFocus
                disabled={loading}
                className="w-full rounded-md border border-border bg-background px-3 py-2 pr-10 text-sm outline-none transition-colors focus:border-primary disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => setShowCurrent(!showCurrent)}
                tabIndex={-1}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="new-password-change" className="mb-1.5 block text-sm font-medium">
              New Password
            </label>
            <div className="relative">
              <input
                id="new-password-change"
                type={showNew ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={loading}
                placeholder="min 4 characters"
                className="w-full rounded-md border border-border bg-background px-3 py-2 pr-10 text-sm outline-none transition-colors focus:border-primary disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => setShowNew(!showNew)}
                tabIndex={-1}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && <p className="text-sm text-red-500">{error}</p>}
          {success && <p className="text-sm text-green-500">{success}</p>}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={loading || !currentPassword || !newPassword || newPassword.length < 4}
              className="flex flex-1 items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Changing...
                </>
              ) : (
                "Change Password"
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
      </div>
    </div>
  );
}
