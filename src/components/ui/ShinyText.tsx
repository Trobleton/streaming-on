"use client";

interface ShinyTextProps {
  text: string;
  className?: string;
}

/**
 * React Bits–style ShinyText: subtle metallic shimmer sweep across text.
 */
export function ShinyText({ text, className = "" }: ShinyTextProps) {
  return (
    <span
      className={`animate-shiny inline-block bg-clip-text text-transparent ${className}`}
      style={{
        backgroundImage:
          "linear-gradient(120deg, rgba(148,163,184,0.85) 38%, #FFFFFF 50%, rgba(148,163,184,0.85) 62%)",
      }}
    >
      {text}
    </span>
  );
}
