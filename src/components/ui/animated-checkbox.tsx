"use client";

import { motion, AnimatePresence } from "motion/react";
import { cn } from "@/lib/utils";

interface AnimatedCheckboxProps {
  checked: boolean;
  indeterminate?: boolean;
  onChange: () => void;
  onClick?: (e: React.MouseEvent) => void;
  className?: string;
  size?: "sm" | "md";
}

const sizeMap = {
  sm: { box: "h-4 w-4", icon: 10, stroke: 2 },
  md: { box: "h-[18px] w-[18px]", icon: 12, stroke: 2 },
};

export function AnimatedCheckbox({
  checked,
  indeterminate = false,
  onChange,
  onClick,
  className,
  size = "sm",
}: AnimatedCheckboxProps) {
  const isActive = checked || indeterminate;
  const s = sizeMap[size];

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? "mixed" : checked}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(e);
        onChange();
      }}
      className={cn(
        "group relative inline-flex shrink-0 items-center justify-center rounded-[5px] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
        s.box,
        "border",
        isActive
          ? "border-primary bg-primary shadow-[0_0_8px_rgba(255,255,255,0.08)]"
          : "border-white/20 bg-white/5 hover:border-white/40 hover:bg-white/10",
        className
      )}
    >
      <AnimatePresence mode="wait">
        {checked && !indeterminate && (
          <motion.svg
            key="check"
            width={s.icon}
            height={s.icon}
            viewBox="0 0 12 12"
            fill="none"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            transition={{ type: "spring", stiffness: 400, damping: 20 }}
          >
            <motion.path
              d="M2.5 6.5L5 9L9.5 3.5"
              stroke="currentColor"
              strokeWidth={s.stroke}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-primary-foreground"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.25, delay: 0.05, ease: "easeOut" }}
            />
          </motion.svg>
        )}
        {indeterminate && (
          <motion.svg
            key="indeterminate"
            width={s.icon}
            height={s.icon}
            viewBox="0 0 12 12"
            fill="none"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            transition={{ type: "spring", stiffness: 400, damping: 20 }}
          >
            <motion.path
              d="M3 6H9"
              stroke="currentColor"
              strokeWidth={s.stroke}
              strokeLinecap="round"
              className="text-primary-foreground"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
            />
          </motion.svg>
        )}
      </AnimatePresence>
    </button>
  );
}
