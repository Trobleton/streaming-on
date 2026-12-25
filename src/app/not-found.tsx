import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <p className="text-sm font-semibold text-[#38BDF8]">404</p>
      <h1 className="mt-2 text-2xl font-bold text-[#F1F5F9]">
        Title not found
      </h1>
      <p className="mt-2 text-sm text-[#94A3B8]">
        We could not find that movie or show in the current catalog.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-lg bg-[#38BDF8] px-4 py-2 text-sm font-semibold text-[#0D1117] transition-opacity hover:opacity-90"
      >
        Back to search
      </Link>
    </div>
  );
}
