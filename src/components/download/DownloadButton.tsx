"use client";

import { Download } from "lucide-react";
import { ShimmerButton } from "@/components/ui/shimmer-button";

interface DownloadButtonProps {
  filePath: string;
}

export function DownloadButton({ filePath }: DownloadButtonProps) {
  const handleDownload = () => {
    window.open(`/api/files/download?path=${encodeURIComponent(filePath)}`, "_blank");
  };

  return (
    <ShimmerButton
      onClick={handleDownload}
      shimmerColor="#60a5fa"
      background="rgba(37, 99, 235, 0.8)"
      borderRadius="6px"
      shimmerSize="0.05em"
      className="h-7 px-2.5 text-xs"
    >
      <Download className="mr-1 h-3 w-3" />
      Download
    </ShimmerButton>
  );
}
