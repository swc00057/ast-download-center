"use client";

interface PasteConflictDialogProps {
  fileName: string;
  currentIndex: number;
  totalCount: number;
  onOverwrite: () => void;
  onSkip: () => void;
  applyToAll: boolean;
  onApplyToAllChange: (checked: boolean) => void;
}

export function PasteConflictDialog({
  fileName,
  currentIndex,
  totalCount,
  onOverwrite,
  onSkip,
  applyToAll,
  onApplyToAllChange,
}: PasteConflictDialogProps) {
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div
        className="w-full max-w-sm rounded-lg border border-border bg-card p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-base font-semibold text-foreground">File Conflict</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{fileName}</span> already exists
          at the destination.
          {totalCount > 1 && (
            <span className="ml-1 text-xs">({currentIndex + 1} of {totalCount})</span>
          )}
        </p>

        {totalCount > 1 && (
          <label className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={applyToAll}
              onChange={(e) => onApplyToAllChange(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-border accent-primary"
            />
            Apply to all remaining files
          </label>
        )}

        <div className="mt-4 flex justify-end gap-2">
          <button
            onClick={onSkip}
            className="rounded-md border border-border px-3 py-1.5 text-sm transition-colors hover:bg-accent"
          >
            Skip
          </button>
          <button
            onClick={onOverwrite}
            className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Overwrite
          </button>
        </div>
      </div>
    </div>
  );
}
