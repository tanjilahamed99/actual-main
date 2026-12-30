"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Clock, Loader2, Lock, PenLine, Target } from "lucide-react";
import { useAuthStore } from "@/features/Useauthstore";
import { useModuleTestStore } from "@/features/Useteststore";
import { getMyReadingAttempts } from "@/actions/test";
import { getMyWritingAttempts } from "@/actions/writing";

const STATUS_COPY = {
  pending: ["Waiting for approval", "An admin needs to approve your account before you can start tests. We will email you."],
  rejected: ["Account not approved", "If you think this is a mistake, please contact support."],
};

const day = (d) => new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const sessions = useModuleTestStore((s) => s.sessions);
  const [reading, setReading] = useState(null);
  const [writing, setWriting] = useState(null);
  const [failed, setFailed] = useState(false);

  const approved = user?.role === "admin" || user?.status === "approved";

  useEffect(() => {
    if (!approved) return;
    Promise.all([getMyReadingAttempts(), getMyWritingAttempts()])
      .then(([r, w]) => {
        setReading(r.data.attempts ?? []);
        setWriting(w.data.attempts ?? []);
      })
      .catch(() => setFailed(true));
  }, [approved]);

  if (!user) return null;

  const loading = approved && !failed && (!reading || !writing);
  const rList = reading ?? [];
  const wList = writing ?? [];
  const bands = rList.map((a) => parseFloat(a.band)).filter(Number.isFinite);
  const average = bands.length ? (bands.reduce((a, b) => a + b, 0) / bands.length).toFixed(1) : "—";
  const minutes = Math.round(rList.reduce((s, a) => s + (a.timeSpentSeconds || 0), 0) / 60);

  const unfinished = Object.entries(sessions)
    .filter(([key, s]) => key.startsWith("reading:") && ["in-progress", "time-up"].includes(s.status))
    .map(([key]) => key.split(":")[1]);

  const stats = [
    { label: "Reading tests done", value: rList.length, icon: CheckCircle2 },
    { label: "Average reading band", value: average, icon: Target },
    { label: "Essays submitted", value: wList.length, icon: PenLine },
    { label: "Reading time", value: minutes ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : "—", icon: Clock },
  ];

  return (
    <div className="min-h-screen bg-paper">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <Link href="/" className="text-xs text-muted hover:text-ink">← Home</Link>
        <h1 className="mt-3 font-display text-2xl text-ink sm:text-3xl">
          Welcome{user.fullName ? `, ${user.fullName}` : ""}
        </h1>
        <p className="mt-1 text-sm text-muted">{user.email}</p>

        {!approved ? (
          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-line bg-paper-raised p-5">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-clay" />
            <div>
              <p className="font-medium text-ink">{STATUS_COPY[user.status]?.[0] ?? "Limited access"}</p>
              <p className="mt-1 text-sm text-muted">{STATUS_COPY[user.status]?.[1] ?? "Contact support."}</p>
              <Link href="/demo" className="mt-3 inline-block text-sm font-medium text-indigo-deep underline">
                Try a demo test while you wait
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <Action href="/reading" icon={BookOpen} title="Practise Reading" note="60 minutes, scored at once" />
              <Action href="/writing" icon={PenLine} title="Practise Writing" note="Marked by an examiner" />
            </div>

            {unfinished.map((n) => (
              <Link key={n} href={`/reading/${n}`} className="mt-3 flex items-center justify-between rounded-2xl border border-gold/40 bg-gold-soft/20 p-4 text-sm text-ink">
                Continue Reading Test {n} <ArrowRight className="h-4 w-4" />
              </Link>
            ))}

            {failed && <p className="mt-6 text-sm text-clay">Could not load your results. Please refresh the page.</p>}

            <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {stats.map((s) => (
                <div key={s.label} className="rounded-2xl border border-line bg-paper-raised p-4">
                  <s.icon className="h-4 w-4 text-indigo-deep" />
                  <p className="mt-2 font-display text-2xl text-ink">{loading ? "…" : s.value}</p>
                  <p className="text-xs text-muted">{s.label}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <Results title="Reading results" loading={loading} empty="No results yet. Take your first test.">
                {rList.slice(0, 8).map((a) => (
                  <Result key={a._id} href={`/reading/${a.testNumber}`} title={a.testTitle || `Reading Test ${a.testNumber}`} date={day(a.submittedAt)} badge={`${a.score}/${a.totalQuestions} · Band ${a.band}`} />
                ))}
              </Results>
              <Results title="Writing results" loading={loading} empty="No essays submitted yet.">
                {wList.slice(0, 8).map((a) => (
                  <Result key={a._id} href={`/writing/${a.testNumber}`} title={a.testTitle || `Writing Test ${a.testNumber}`} date={day(a.submittedAt)} badge={a.status === "marked" ? `Band ${a.overallBand ?? "—"}` : "Waiting for marking"} />
                ))}
              </Results>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Action({ href, icon: Icon, title, note }) {
  return (
    <Link href={href} className="flex items-center gap-4 rounded-2xl bg-indigo-deep p-5 text-paper transition hover:bg-ink">
      <Icon className="h-6 w-6 shrink-0" />
      <span className="flex-1">
        <span className="block font-medium">{title}</span>
        <span className="block text-xs text-paper/70">{note}</span>
      </span>
      <ArrowRight className="h-4 w-4" />
    </Link>
  );
}

function Results({ title, loading, empty, children }) {
  return (
    <section className="rounded-2xl border border-line bg-paper-raised p-5">
      <h2 className="font-semibold text-ink">{title}</h2>
      <div className="mt-2 divide-y divide-line">
        {loading ? (
          <Loader2 className="mx-auto my-6 h-5 w-5 animate-spin text-muted" />
        ) : children.length ? (
          children
        ) : (
          <p className="py-6 text-sm text-muted">{empty}</p>
        )}
      </div>
    </section>
  );
}

function Result({ href, title, date, badge }) {
  return (
    <Link href={href} className="flex items-center justify-between gap-3 py-3 hover:bg-paper/60">
      <span className="min-w-0">
        <span className="block truncate text-sm text-ink">{title}</span>
        <span className="block text-xs text-muted">{date}</span>
      </span>
      <span className="shrink-0 rounded-full bg-gold-soft/40 px-2.5 py-1 font-mono text-xs text-ink">{badge}</span>
    </Link>
  );
}
