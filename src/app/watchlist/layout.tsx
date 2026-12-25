import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Watchlist",
  description: "Your personal local watchlist on Streaming On.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function WatchlistLayout({ children }: { children: ReactNode }) {
  return children;
}
