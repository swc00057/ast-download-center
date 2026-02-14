"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  FolderOpen,
  FolderClosed,
  ChevronRight,
  ChevronDown,
  Loader2,
  Trash2,
} from "lucide-react";
import type { FileItem } from "@/types/files";

interface SidebarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  refreshKey?: number;
  isOpen?: boolean;
  onClose?: () => void;
  trashCount?: number;
}

interface TreeNodeData {
  name: string;
  path: string;
  children: TreeNodeData[] | null; // null = not loaded
  loading: boolean;
}

function TreeNode({
  node,
  depth,
  currentPath,
  openFolders,
  loadingFolders,
  onToggle,
  onNavigate,
}: {
  node: TreeNodeData;
  depth: number;
  currentPath: string;
  openFolders: Set<string>;
  loadingFolders: Set<string>;
  onToggle: (path: string) => void;
  onNavigate: (path: string) => void;
}) {
  const isOpen = openFolders.has(node.path);
  const isLoading = loadingFolders.has(node.path);
  const isActive = currentPath === node.path;
  const isAncestor =
    currentPath.startsWith(node.path + "/") && currentPath !== node.path;

  return (
    <div>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onNavigate(node.path);
          if (!isOpen) {
            onToggle(node.path);
          }
        }}
        className={`flex w-full items-center gap-1 rounded-md py-1.5 pr-2 text-left text-sm transition-colors hover:bg-accent ${
          isActive
            ? "bg-accent font-medium text-foreground"
            : isAncestor
              ? "text-foreground/80"
              : "text-muted-foreground"
        }`}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
      >
        <span
          className="flex h-4 w-4 shrink-0 items-center justify-center"
          onClick={(e) => {
            e.stopPropagation();
            onToggle(node.path);
          }}
        >
          {isLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
          ) : isOpen ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" />
          )}
        </span>
        {isOpen ? (
          <FolderOpen className="h-4 w-4 shrink-0 text-amber-500" />
        ) : (
          <FolderClosed className="h-4 w-4 shrink-0 text-amber-500" />
        )}
        <span className="truncate">{node.name}</span>
      </button>

      {isOpen && node.children && node.children.length > 0 && (
        <div>
          {node.children.map((child) => (
            <TreeNode
              key={child.path}
              node={child}
              depth={depth + 1}
              currentPath={currentPath}
              openFolders={openFolders}
              loadingFolders={loadingFolders}
              onToggle={onToggle}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function Sidebar({ currentPath, onNavigate, refreshKey, isOpen = false, onClose, trashCount = 0 }: SidebarProps) {
  const [rootNodes, setRootNodes] = useState<TreeNodeData[]>([]);
  const [openFolders, setOpenFolders] = useState<Set<string>>(new Set());
  const [loadingFolders, setLoadingFolders] = useState<Set<string>>(new Set());
  const [rootLoading, setRootLoading] = useState(true);
  const childrenCache = useRef<Map<string, TreeNodeData[]>>(new Map());

  // Fetch children for a given path
  const fetchChildren = useCallback(async (path: string): Promise<TreeNodeData[]> => {
    const cached = childrenCache.current.get(path);
    if (cached) return cached;

    try {
      const res = await fetch(`/api/files?path=${encodeURIComponent(path)}`);
      if (!res.ok) return [];
      const data = await res.json();
      const dirs = (data.files || [])
        .filter((f: FileItem) => f.isDirectory)
        .map((f: FileItem): TreeNodeData => ({
          name: f.name,
          path: f.path,
          children: null,
          loading: false,
        }));
      childrenCache.current.set(path, dirs);
      return dirs;
    } catch {
      return [];
    }
  }, []);

  // Update children of a node in the tree (immutably)
  const updateNodeChildren = useCallback(
    (nodes: TreeNodeData[], targetPath: string, children: TreeNodeData[]): TreeNodeData[] => {
      return nodes.map((node) => {
        if (node.path === targetPath) {
          return { ...node, children, loading: false };
        }
        if (node.children && targetPath.startsWith(node.path + "/")) {
          return {
            ...node,
            children: updateNodeChildren(node.children, targetPath, children),
          };
        }
        return node;
      });
    },
    []
  );

  // Load root folders
  useEffect(() => {
    setRootLoading(true);
    childrenCache.current.clear();
    fetchChildren("").then((nodes) => {
      setRootNodes(nodes);
      setRootLoading(false);
    });
  }, [refreshKey, fetchChildren]);

  // Auto-expand path to current location
  useEffect(() => {
    if (!currentPath) return;

    const parts = currentPath.split("/");
    const pathsToOpen: string[] = [];
    for (let i = 1; i <= parts.length; i++) {
      pathsToOpen.push(parts.slice(0, i).join("/"));
    }

    // Sequentially load and open each segment
    let cancelled = false;
    (async () => {
      const newOpen = new Set(openFolders);
      let currentNodes = rootNodes;

      for (const p of pathsToOpen) {
        if (cancelled) return;
        newOpen.add(p);

        // Find this node in currentNodes
        const parentPath = p.split("/").slice(0, -1).join("/") || "";
        const parentChildren = parentPath === ""
          ? currentNodes
          : findNodeChildren(currentNodes, parentPath);

        if (parentChildren) {
          const node = parentChildren.find((n) => n.path === p);
          if (node && !node.children) {
            setLoadingFolders((prev) => new Set(prev).add(p));
            const children = await fetchChildren(p);
            if (cancelled) return;
            setRootNodes((prev) => updateNodeChildren(prev, p, children));
            setLoadingFolders((prev) => {
              const next = new Set(prev);
              next.delete(p);
              return next;
            });
          }
        }
      }

      if (!cancelled) {
        setOpenFolders((prev) => {
          const merged = new Set(prev);
          pathsToOpen.forEach((p) => merged.add(p));
          return merged;
        });
      }
    })();

    return () => {
      cancelled = true;
    };
    // Only run when currentPath changes, not on every openFolders/rootNodes change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPath, fetchChildren, updateNodeChildren]);

  // Toggle a folder open/closed
  const handleToggle = useCallback(
    async (path: string) => {
      if (openFolders.has(path)) {
        setOpenFolders((prev) => {
          const next = new Set(prev);
          next.delete(path);
          return next;
        });
        return;
      }

      // Open and load children if needed
      setOpenFolders((prev) => new Set(prev).add(path));

      // Check if children already loaded in tree
      const node = findNode(rootNodes, path);
      if (node && node.children !== null) return;

      setLoadingFolders((prev) => new Set(prev).add(path));
      const children = await fetchChildren(path);
      setRootNodes((prev) => updateNodeChildren(prev, path, children));
      setLoadingFolders((prev) => {
        const next = new Set(prev);
        next.delete(path);
        return next;
      });
    },
    [openFolders, rootNodes, fetchChildren, updateNodeChildren]
  );

  const handleNavAndClose = useCallback((path: string) => {
    onNavigate(path);
    onClose?.();
  }, [onNavigate, onClose]);

  const sidebarContent = (
    <div className="p-3">
      <h2 className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Folders
      </h2>

      {rootLoading ? (
        <div className="flex items-center gap-2 px-2 py-4 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading...
        </div>
      ) : (
        <nav className="flex flex-col gap-0.5">
          {/* All Files root button */}
          <button
            onClick={() => handleNavAndClose("")}
            className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent ${
              currentPath === ""
                ? "bg-accent font-medium text-foreground"
                : "text-muted-foreground"
            }`}
          >
            <FolderOpen className="h-4 w-4 text-amber-500" />
            <span>All Files</span>
          </button>

          {rootNodes.length === 0 ? (
            <div className="px-2 py-2 text-xs text-muted-foreground">
              No folders
            </div>
          ) : (
            rootNodes.map((node) => (
              <TreeNode
                key={node.path}
                node={node}
                depth={0}
                currentPath={currentPath}
                openFolders={openFolders}
                loadingFolders={loadingFolders}
                onToggle={handleToggle}
                onNavigate={handleNavAndClose}
              />
            ))
          )}

          {/* Trash */}
          <div className="mt-2 border-t border-border pt-2">
            <button
              onClick={() => handleNavAndClose("__trash__")}
              className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent ${
                currentPath === "__trash__"
                  ? "bg-accent font-medium text-foreground"
                  : "text-muted-foreground"
              }`}
            >
              <Trash2 className="h-4 w-4 text-muted-foreground" />
              <span>Trash</span>
              {trashCount > 0 && (
                <span className="ml-auto rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                  {trashCount}
                </span>
              )}
            </button>
          </div>
        </nav>
      )}
    </div>
  );

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 md:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar: mobile slide-in drawer + desktop fixed */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-40 w-60 shrink-0 overflow-y-auto border-r border-border bg-card
          transition-transform duration-200 ease-in-out
          md:relative md:z-auto md:block md:translate-x-0 md:bg-card/50
          ${isOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        {sidebarContent}
      </aside>
    </>
  );
}

// Helper: find a node in the tree by path
function findNode(nodes: TreeNodeData[], path: string): TreeNodeData | null {
  for (const node of nodes) {
    if (node.path === path) return node;
    if (node.children && path.startsWith(node.path + "/")) {
      const found = findNode(node.children, path);
      if (found) return found;
    }
  }
  return null;
}

// Helper: find children of a node by path
function findNodeChildren(nodes: TreeNodeData[], path: string): TreeNodeData[] | null {
  if (path === "") return nodes;
  const node = findNode(nodes, path);
  return node?.children ?? null;
}
