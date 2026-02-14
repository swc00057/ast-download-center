"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Check, Link, ChevronDown, Globe, Wifi } from "lucide-react";
import { copyToClipboard } from "@/lib/clipboard";

interface LinkCopyButtonProps {
  filePath: string;
}

// Cache sharing status with 5-minute TTL
let shareStatus: { enabled: boolean; tunnelUrl: string | null } | null = null;
let cacheTime = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes
let fetching = false;
const listeners = new Set<(s: { enabled: boolean; tunnelUrl: string | null }) => void>();

function fetchShareStatus() {
  const now = Date.now();
  if (shareStatus && now - cacheTime < CACHE_TTL) return;
  if (fetching) return;
  fetching = true;
  fetch("/api/share/status")
    .then((r) => r.json())
    .then((data) => {
      shareStatus = { enabled: data.enabled, tunnelUrl: data.tunnelUrl };
      cacheTime = Date.now();
      listeners.forEach((fn) => fn(shareStatus!));
    })
    .catch(() => {
      shareStatus = { enabled: false, tunnelUrl: null };
      cacheTime = Date.now();
      listeners.forEach((fn) => fn(shareStatus!));
    })
    .finally(() => { fetching = false; });
}

export function LinkCopyButton({ filePath }: LinkCopyButtonProps) {
  const [copied, setCopied] = useState<"internal" | "external" | null>(null);
  const [showMenu, setShowMenu] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const [externalEnabled, setExternalEnabled] = useState(shareStatus?.enabled ?? false);
  const [tunnelUrl, setTunnelUrl] = useState(shareStatus?.tunnelUrl ?? null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (s: { enabled: boolean; tunnelUrl: string | null }) => {
      setExternalEnabled(s.enabled);
      setTunnelUrl(s.tunnelUrl);
    };
    // Use cached value if fresh
    if (shareStatus && Date.now() - cacheTime < CACHE_TTL) {
      setExternalEnabled(shareStatus.enabled);
      setTunnelUrl(shareStatus.tunnelUrl);
    }
    listeners.add(handler);
    fetchShareStatus();
    return () => { listeners.delete(handler); };
  }, []);

  useEffect(() => {
    if (!showMenu) return;
    const handler = (e: MouseEvent) => {
      const t = e.target as Node;
      if (btnRef.current?.contains(t)) return;
      if (menuRef.current?.contains(t)) return;
      setShowMenu(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showMenu]);

  const createShortLink = useCallback(async (): Promise<string | null> => {
    try {
      const res = await fetch("/api/shorten", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: filePath }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      return data.code;
    } catch {
      return null;
    }
  }, [filePath]);

  const handleCopyInternal = useCallback(async () => {
    setShowMenu(false);
    const code = await createShortLink();
    const url = code
      ? `${window.location.origin}/s/${code}`
      : `${window.location.origin}/api/files/download?path=${encodeURIComponent(filePath)}`;
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopied("internal");
      setTimeout(() => setCopied(null), 2000);
    }
  }, [filePath, createShortLink]);

  const handleCopyExternal = useCallback(async () => {
    setShowMenu(false);
    if (!tunnelUrl) return;
    const code = await createShortLink();
    const url = code
      ? `${tunnelUrl}/s/${code}`
      : `${tunnelUrl}/api/files/download?path=${encodeURIComponent(filePath)}`;
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopied("external");
      setTimeout(() => setCopied(null), 2000);
    }
  }, [filePath, tunnelUrl, createShortLink]);

  const BTN_CLASS = "inline-flex h-7 w-[100px] items-center justify-center gap-1 rounded-md border text-xs transition-colors";

  if (copied) {
    return (
      <button className={`${BTN_CLASS} border-green-500/30 bg-green-500/10 text-green-500`}>
        <Check className="h-3 w-3" />
        <span>{copied === "external" ? "External" : "Copied"}</span>
      </button>
    );
  }

  // No external sharing: simple copy button
  if (!externalEnabled) {
    return (
      <button
        onClick={handleCopyInternal}
        className={`${BTN_CLASS} border-border text-muted-foreground hover:bg-accent hover:text-foreground`}
      >
        <Link className="h-3 w-3" />
        <span>Copy Link</span>
      </button>
    );
  }

  // External sharing available: dropdown
  return (
    <>
      <button
        ref={btnRef}
        onClick={() => {
          if (!showMenu && btnRef.current) {
            const rect = btnRef.current.getBoundingClientRect();
            const menuH = 110;
            const openUp = rect.bottom + menuH > window.innerHeight;
            setPos({
              top: openUp ? rect.top - menuH : rect.bottom + 4,
              left: Math.max(8, rect.right - 176),
            });
          }
          setShowMenu(!showMenu);
        }}
        className={`${BTN_CLASS} border-border text-muted-foreground hover:bg-accent hover:text-foreground`}
      >
        <Link className="h-3 w-3" />
        <span>Copy Link</span>
        <ChevronDown className="h-3 w-3" />
      </button>

      {showMenu && (
        <div
          ref={menuRef}
          className="fixed z-[300] w-44 rounded-lg border border-border bg-card py-1 shadow-xl"
          style={{ top: pos.top, left: pos.left }}
        >
          <button
            onClick={handleCopyInternal}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-accent"
          >
            <Wifi className="h-3.5 w-3.5 text-blue-500" />
            <div>
              <div className="font-medium text-foreground">Internal Link</div>
              <div className="text-muted-foreground">Local network</div>
            </div>
          </button>
          <button
            onClick={handleCopyExternal}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-accent"
          >
            <Globe className="h-3.5 w-3.5 text-green-500" />
            <div>
              <div className="font-medium text-foreground">External Link</div>
              <div className="text-muted-foreground">Cloudflare Tunnel</div>
            </div>
          </button>
        </div>
      )}
    </>
  );
}
