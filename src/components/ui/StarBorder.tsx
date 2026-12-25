"use client";

import type { ReactNode } from "react";

interface StarBorderProps {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  color?: string;
  active?: boolean;
}

/**
 * React Bits–style StarBorder: subtle animated luminous glints travelling
 * along the top and bottom edges of a container.
 */
export function StarBorder({
  children,
  className = "",
  innerClassName = "",
  color = "#38BDF8",
  active = false,
}: StarBorderProps) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl p-[1px] transition-shadow duration-300 ${
        active ? "shadow-[0_0_32px_-8px_rgba(56,189,248,0.45)]" : ""
      } ${className}`}
    >
      <div
        aria-hidden="true"
        className="animate-star-bottom pointer-events-none absolute -bottom-[10px] right-[-250%] z-0 h-[50%] w-[300%] rounded-full opacity-70"
        style={{
          background: `radial-gradient(circle, ${color}, transparent 12%)`,
        }}
      />
      <div
        aria-hidden="true"
        className="animate-star-top pointer-events-none absolute -top-[10px] left-[-250%] z-0 h-[50%] w-[300%] rounded-full opacity-70"
        style={{
          background: `radial-gradient(circle, ${color}, transparent 12%)`,
        }}
      />
      <div
        className={`relative z-10 rounded-[15px] bg-[#131922] ${innerClassName}`}
      >
        {children}
      </div>
    </div>
  );
}
