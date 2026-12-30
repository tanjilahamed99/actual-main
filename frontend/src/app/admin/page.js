"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  AlertCircle, ArrowRight, BookOpen, CheckCircle2, ClipboardList,
  Loader2, PenLine, RefreshCw, Target, Users,
} from "lucide-react";
import { adminGetStats, adminUpdateUserStatus } from "@/actions/admin";

const day = (d) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "";

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await adminGetStats();
      setData(res.data);
      setError(false);
    } catch (err) {
      console.error("admin dashboard load failed", err);
      setError(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const decide = async (user, status) => {
    if (status === "rejected" && !window.confirm(`Reject ${user.fullName || user.email}?`)) return;
    setBusy(user._id);
    try {
      const res = await adminUpdateUserStatus(user._id, status);
      toast.success(status === "approved" ? "Student approved" : "Student rejected");
      if (res.data.emailSent === false) toast.warning("Saved, but the email could not be sent.");
      await load();
    } catch (err) {
      toast.error(err?.response?.data?.message ?? "Could not update this student");
    } finally {
      setBusy(null);
    }
  };

  if (error && !data) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
        <AlertCircle className="h-8 w-8 text-clay" />
        <p className="text-sm text-muted">Could not load the dashboard. Is the server running?</p>
        <button onClick={load} className="rounded-full bg-indigo-deep px-5 py-2 text-sm text-paper">
          Try again
        </button>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted" />
      </div>
    );
  }

  const { stats, pendingUsers, pendingWriting, recentAttempts, recentTests } = data;
  const { users, reading, writing, submissions, readingAttempts } = stats;

  const cards = [
    { label: "Students", value: users.total, note: `${users.approved} approved · ${users.pending} waiting · ${users.rejected} rejected`, icon: Users, href: "/admin/users" },
    { label: "Reading tests", value: reading.total, note: `${reading.published} published · ${reading.draft} draft`, icon: BookOpen, href: "/admin/reading" },
    { label: "Writing tests", value: writing.total, note: `${writing.published} published · ${writing.draft} draft`, icon: PenLine, href: "/admin/writing" },
    { label: "Writing submissions", value: submissions.total, note: `${submissions.pending} to mark · ${submissions.marked} marked`, icon: ClipboardList, href: "/admin/writing/attempts" },
    { label: "Reading results", value: readingAttempts.total, note: "Latest result per student per test", icon: CheckCircle2, href: "/admin/reading-attempts" },
    { label: "Average reading band", value: readingAttempts.averageBand ?? "—", note: "Across all results", icon: Target, href: "/admin/reading-attempts" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink">
          {users.pending + submissions.pending === 0
            ? "Nothing is waiting for you."
            : `Needs your action: ${users.pending} student(s) to approve, ${submissions.pending} essay(s) to mark.`}
        </p>
        <button onClick={load} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper-raised px-4 py-2 text-xs text-ink">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="rounded-2xl border border-line bg-paper-raised p-5 transition hover:border-ink/30">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted">{c.label}</p>
              <c.icon className="h-4 w-4 text-indigo-deep" />
            </div>
            <p className="mt-2 font-display text-3xl text-ink">{c.value}</p>
            <p className="mt-1 text-xs text-muted">{c.note}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Students waiting for approval" href="/admin/users" empty="No students are waiting.">
          {pendingUsers.map((u) => (
            <div key={u._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <Who name={u.fullName} detail={`${u.email} · joined ${day(u.createdAt)}`} />
              <div className="flex gap-2">
                <button disabled={busy === u._id} onClick={() => decide(u, "approved")} className="rounded-full bg-sage px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                  Approve
                </button>
                <button disabled={busy === u._id} onClick={() => decide(u, "rejected")} className="rounded-full border border-clay/40 px-3 py-1.5 text-xs text-clay disabled:opacity-50">
                  Reject
                </button>
              </div>
            </div>
          ))}
        </Panel>

        <Panel title="Essays to mark (oldest first)" href="/admin/writing/attempts" empty="No essays are waiting.">
          {pendingWriting.map((a) => (
            <Row key={a._id} href={`/admin/writing/attempts/${a._id}`}>
              <Who name={a.userName || a.userEmail} detail={`${a.testTitle || `Writing ${a.testNumber}`} · ${day(a.submittedAt)}`} />
              <span className="shrink-0 text-xs font-semibold text-indigo-deep">Mark</span>
            </Row>
          ))}
        </Panel>

        <Panel title="Latest reading results" href="/admin/reading-attempts" empty="No results yet.">
          {recentAttempts.map((a) => (
            <div key={a._id} className="flex items-center justify-between gap-3 py-3">
              <Who name={a.userName || a.userEmail} detail={`${a.testTitle || `Test ${a.testNumber}`} · ${day(a.submittedAt)}`} />
              <span className="shrink-0 font-mono text-xs text-ink">
                {a.score}/{a.totalQuestions} · Band {a.band}
              </span>
            </div>
          ))}
        </Panel>

        <Panel title="Recently edited reading tests" href="/admin/reading" empty="No tests yet.">
          {recentTests.map((t) => (
            <Row key={t._id} href={`/admin/reading/edit/${t.testNumber}`}>
              <Who name={t.title} detail={`Test ${t.testNumber} · ${day(t.updatedAt)}`} />
              <span className="shrink-0 text-xs capitalize text-muted">{t.status}</span>
            </Row>
          ))}
        </Panel>
      </div>
    </div>
  );
}

function Panel({ title, href, empty, children }) {
  return (
    <section className="rounded-2xl border border-line bg-paper-raised p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg text-ink">{title}</h2>
        <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-xs text-indigo-deep hover:underline">
          View all <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
      <div className="mt-3 divide-y divide-line">
        {children.length ? children : <p className="py-6 text-center text-sm text-muted">{empty}</p>}
      </div>
    </section>
  );
}

function Row({ href, children }) {
  return (
    <Link href={href} className="flex items-center justify-between gap-3 py-3 hover:bg-paper/60">
      {children}
    </Link>
  );
}

function Who({ name, detail }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-sm text-ink">{name || "Unnamed"}</p>
      <p className="truncate text-xs text-muted">{detail}</p>
    </div>
  );
}
