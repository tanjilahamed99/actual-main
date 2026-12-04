"use client";

import Link from "next/link";

export default function Pagination({ currentPage, totalPages }) {
  if (totalPages <= 1) return null;

  const getPageNumbers = () => {
    const pages = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push("...");
      for (let i = Math.max(2, currentPage - 1); i <= Math.min(totalPages - 1, currentPage + 1); i++) {
        pages.push(i);
      }
      if (currentPage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  };

  const btnBase = "flex h-9 min-w-[36px] items-center justify-center rounded-lg border px-2.5 font-sans text-sm font-medium transition-all duration-150";

  return (
    <div className="flex items-center justify-center gap-1 pt-6">
      {currentPage > 1 && (
        <Link
          href={`?page=${currentPage - 1}`}
          className={`${btnBase} border-line bg-paper-raised text-ink hover:border-gold hover:text-gold`}
        >
          ‹ Prev
        </Link>
      )}

      {getPageNumbers().map((num, idx) =>
        num === "..." ? (
          <span key={`e-${idx}`} className="select-none px-2 text-sm text-muted">
            …
          </span>
        ) : (
          <Link
            key={num}
            href={`?page=${num}`}
            className={`${btnBase} ${
              num === currentPage
                ? "border-gold bg-gold text-indigo-deep font-semibold"
                : "border-line bg-paper-raised text-ink hover:border-gold hover:text-gold"
            }`}
          >
            {num}
          </Link>
        )
      )}

      {currentPage < totalPages && (
        <Link
          href={`?page=${currentPage + 1}`}
          className={`${btnBase} border-line bg-paper-raised text-ink hover:border-gold hover:text-gold`}
        >
          Next ›
        </Link>
      )}
    </div>
  );
}