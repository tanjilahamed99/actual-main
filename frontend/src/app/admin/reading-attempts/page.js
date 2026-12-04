"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import Link from "next/link"; // ✅ Added this import
import { toast } from "sonner";
import { Loader2, Search, History, Trash2, Filter } from "lucide-react";
import {
  adminGetAllReadingAttempts,
  adminDeleteReadingAttempt,
} from "@/actions/admin";

// ─── Helpers ────────────────────────────────────────────────────────────────
function formatDate(iso) {
  return new Date(iso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s}s`;
}

export default function AdminReadingAttemptsPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // ── Read state from URL ──────────────────────────────────────────────────
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
  const search = searchParams.get("q") || "";
  const band = searchParams.get("band") || "";
  const limit = searchParams.get("limit") || "10";

  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [deleteId, setDeleteId] = useState(null);

  // ── Fetch Data ───────────────────────────────────────────────────────────
  const fetchAttempts = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await adminGetAllReadingAttempts({
        page,
        q: search || undefined,
        band: band || undefined,
        limit: limit,
      });
      if (data.success) {
        setAttempts(data.attempts || []);
        setMeta(data.pagination || { total: 0, totalPages: 1 });
      }
    } catch (err) {
      toast.error("Failed to load attempts");
    } finally {
      setLoading(false);
    }
  }, [page, search, band, limit]);

  useEffect(() => {
    fetchAttempts();
  }, [fetchAttempts]);

  // ── Update URL Params ────────────────────────────────────────────────────
  const updateParams = useCallback(
    (updates) => {
      const params = new URLSearchParams(searchParams.toString());
      
      Object.entries(updates).forEach(([key, value]) => {
        if (value === null || value === "") params.delete(key);
        else params.set(key, value);
      });

      // If search, band, or limit changes, reset page to 1
      if (updates.q !== undefined || updates.band !== undefined || updates.limit !== undefined) {
        params.delete("page");
      }

      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [router, pathname, searchParams]
  );

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await adminDeleteReadingAttempt(deleteId);
      setAttempts((prev) => prev.filter((a) => a._id !== deleteId));
      toast.success("Attempt deleted");
      fetchAttempts(); // Refresh to get correct count
    } catch (err) {
      toast.error("Failed to delete attempt");
    } finally {
      setDeleteId(null);
    }
  };

  const bands = ["4.0", "4.5", "5.0", "5.5", "6.0", "6.5", "7.0", "7.5", "8.0", "8.5", "9.0"];

  // ── Pagination Links ─────────────────────────────────────────────────────
  const createPageLink = (newPage) => {
    const params = new URLSearchParams(searchParams.toString());
    if (newPage === 1) params.delete("page");
    else params.set("page", newPage.toString());
    return `${pathname}?${params.toString()}`;
  };

  const getPageNumbers = () => {
    if (meta.totalPages <= 7) return Array.from({ length: meta.totalPages }, (_, i) => i + 1);
    const pages = [1];
    if (page > 3) pages.push("...");
    for (let i = Math.max(2, page - 1); i <= Math.min(meta.totalPages - 1, page + 1); i++) pages.push(i);
    if (page < meta.totalPages - 2) pages.push("...");
    pages.push(meta.totalPages);
    return pages;
  };

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink">Reading Attempts</h1>
          <p className="mt-1 font-sans text-sm text-muted">
            {loading ? "Loading..." : `${meta.total} total student attempts.`}
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="text"
              placeholder="Search name, email, test..."
              defaultValue={search}
              onChange={(e) => updateParams({ q: e.target.value })}
              className="w-full rounded-full border border-line bg-paper-raised py-2.5 pl-10 pr-4 font-sans text-sm text-ink placeholder:text-muted focus:border-indigo-deep focus:outline-none sm:w-64"
            />
          </div>

          {/* Band Filter */}
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <select
              value={band}
              onChange={(e) => updateParams({ band: e.target.value })}
              className="w-full cursor-pointer appearance-none rounded-full border border-line bg-paper-raised py-2.5 pl-10 pr-8 font-sans text-sm text-ink focus:border-indigo-deep focus:outline-none sm:w-40"
            >
              <option value="">All Bands</option>
              {bands.map((b) => (
                <option key={b} value={b}>Band {b}</option>
              ))}
            </select>
          </div>

          {/* Limit Selector (For Testing Pagination) */}
          <select
            value={limit}
            onChange={(e) => updateParams({ limit: e.target.value })}
            className="w-full cursor-pointer rounded-full border border-line bg-paper-raised py-2.5 px-4 font-sans text-sm text-ink focus:border-indigo-deep focus:outline-none sm:w-32"
          >
            <option value="10">10 / page</option>
            <option value="20">20 / page</option>
            <option value="50">50 / page</option>
            <option value="1">1 / page (Test)</option>
          </select>
        </div>
      </div>

      {/* Table Card */}
      <div className="rounded-2xl border border-line bg-paper-raised">
        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted" />
          </div>
        ) : attempts.length === 0 ? (
          <div className="py-20 text-center">
            <p className="font-display text-2xl text-ink/20">No attempts found</p>
            <p className="mt-2 font-sans text-sm text-muted">
              {search || band ? "Try adjusting your filters." : "When students take tests, their scores will appear here."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line font-mono text-[11px] uppercase tracking-wider text-muted">
                  <th className="px-5 py-3 font-medium">Student</th>
                  <th className="px-5 py-3 font-medium">Test</th>
                  <th className="px-5 py-3 font-medium">Current Score</th>
                  <th className="px-5 py-3 font-medium">Previous Attempts</th>
                  <th className="px-5 py-3 font-medium">Time Taken</th>
                  <th className="px-5 py-3 font-medium">Submitted</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {attempts.map((attempt) => (
                  <tr key={attempt._id} className="text-sm hover:bg-paper">
                    <td className="px-5 py-4">
                      <p className="font-medium text-ink">{attempt.userName}</p>
                      <p className="font-mono text-[11px] text-muted">{attempt.userEmail}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-ink">{attempt.testTitle}</p>
                      <p className="font-mono text-[11px] text-muted">Test #{attempt.testNumber}</p>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center rounded-md bg-green-100 px-2 py-1 text-xs font-bold text-green-700">
                          Band {attempt.band}
                        </span>
                        <span className="text-xs text-muted">{attempt.score} / {attempt.totalQuestions}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      {attempt.previousScores?.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {attempt.previousScores.map((prev, i) => (
                            <span
                              key={i}
                              title={`Scored ${prev.score}/${attempt.totalQuestions} on ${formatDate(prev.date)}`}
                              className="inline-flex items-center gap-1 rounded bg-paper border border-line px-1.5 py-0.5 font-mono text-[10px] text-muted"
                            >
                              <History className="h-3 w-3" />{prev.band}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs italic text-muted">First attempt</span>
                      )}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-muted">{formatTime(attempt.timeSpentSeconds || 0)}</td>
                    <td className="px-5 py-4 font-mono text-xs text-muted">{formatDate(attempt.submittedAt)}</td>
                    <td className="px-5 py-4 text-right">
                      <button
                        onClick={() => setDeleteId(attempt._id)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-clay/10 hover:text-clay"
                        title="Delete attempt"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer & Pagination */}
        {!loading && attempts.length > 0 && (
          <div className="flex flex-col gap-4 border-t border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="font-sans text-sm text-muted">
              Showing <span className="text-ink font-medium">{attempts.length}</span> of{" "}
              <span className="text-ink font-medium">{meta.total}</span> attempts
            </div>

            {meta.totalPages > 1 && (
              <div className="flex items-center gap-1">
                {/* Prev Button */}
                {page > 1 ? (
                  <Link
                    href={createPageLink(page - 1)}
                    className="flex h-9 items-center justify-center rounded-lg border border-line bg-paper-raised px-3 text-sm font-medium text-ink transition-colors hover:border-gold hover:text-gold"
                  >
                    ‹ Prev
                  </Link>
                ) : (
                  <span className="flex h-9 items-center justify-center rounded-lg border border-line bg-paper-raised px-3 text-sm font-medium text-muted opacity-40">
                    ‹ Prev
                  </span>
                )}

                {/* Page Numbers */}
                {getPageNumbers().map((num, idx) =>
                  num === "..." ? (
                    <span key={`e-${idx}`} className="select-none px-2 text-sm text-muted">…</span>
                  ) : (
                    <Link
                      key={num}
                      href={createPageLink(num)}
                      className={`flex h-9 min-w-[36px] items-center justify-center rounded-lg border px-2.5 text-sm font-medium transition-colors ${
                        num === page
                          ? "border-gold bg-gold text-indigo-deep font-semibold"
                          : "border-line bg-paper-raised text-ink hover:border-gold hover:text-gold"
                      }`}
                    >
                      {num}
                    </Link>
                  )
                )}

                {/* Next Button */}
                {page < meta.totalPages ? (
                  <Link
                    href={createPageLink(page + 1)}
                    className="flex h-9 items-center justify-center rounded-lg border border-line bg-paper-raised px-3 text-sm font-medium text-ink transition-colors hover:border-gold hover:text-gold"
                  >
                    Next ›
                  </Link>
                ) : (
                  <span className="flex h-9 items-center justify-center rounded-lg border border-line bg-paper-raised px-3 text-sm font-medium text-muted opacity-40">
                    Next ›
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Delete Confirm Modal */}
      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-line bg-paper-raised p-6 shadow-2xl">
            <h3 className="text-center font-display text-lg text-ink">Delete Attempt?</h3>
            <p className="mt-2 text-center font-sans text-sm text-muted">
              This will permanently remove the student&apos;s score and history for this test.
            </p>
            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setDeleteId(null)}
                className="flex-1 rounded-full border border-line py-2.5 font-sans text-sm font-medium text-ink-soft hover:bg-paper"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                className="flex-1 rounded-full bg-clay py-2.5 font-sans text-sm font-semibold text-white hover:bg-clay/90"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}