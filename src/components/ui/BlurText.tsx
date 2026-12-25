"use client";

interface BlurTextProps {
  text: string;
  className?: string;
}

/**
 * React Bits–style BlurText: reveals each word from soft blur into sharp focus.
 */
export function BlurText({ text, className = "" }: BlurTextProps) {
  const words = text.split(" ");

  return (
    <span className={className}>
      {words.map((word, index) => (
        <span
          key={`${word}-${index}`}
          className="animate-blur-word inline-block opacity-0"
          style={{ animationDelay: `${index * 45}ms` }}
        >
          {word}
          {index < words.length - 1 ? "\u00A0" : ""}
        </span>
      ))}
    </span>
  );
}
