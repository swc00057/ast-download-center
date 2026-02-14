"use client";

import { File, Folder, HardDrive } from "lucide-react";
import { NumberTicker } from "@/components/ui/number-ticker";
import { formatBytes } from "@/lib/format";

interface StatsCardsProps {
  totalFiles: number;
  totalFolders: number;
  totalSize: number;
}

export function StatsCards({ totalFiles, totalFolders, totalSize }: StatsCardsProps) {
  const sizeLabel = formatBytes(totalSize);

  return (
    <div className="flex items-center gap-4 text-sm text-muted-foreground">
      <div className="flex items-center gap-1.5">
        <File className="h-3.5 w-3.5" />
        <NumberTicker value={totalFiles} className="text-sm font-medium text-foreground" />
        <span className="hidden sm:inline">files</span>
      </div>
      <div className="flex items-center gap-1.5">
        <Folder className="h-3.5 w-3.5 text-amber-500" />
        <NumberTicker value={totalFolders} className="text-sm font-medium text-foreground" />
        <span className="hidden sm:inline">folders</span>
      </div>
      <div className="flex items-center gap-1.5">
        <HardDrive className="h-3.5 w-3.5" />
        <span className="font-medium text-foreground">{sizeLabel}</span>
      </div>
    </div>
  );
}
