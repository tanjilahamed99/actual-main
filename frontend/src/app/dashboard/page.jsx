"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Clock, Loader2, Lock, MessageCircle, PenLine, Target } from "lucide-react";
import { useAuthStore } from "@/features/Useauthstore";
import { useModuleTestStore } from "@/features/Useteststore";
import { getMyReadingAttempts } from "@/actions/test";
import { getMyWritingAttempts } from "@/actions/writing";

const WHATSAPP_NUMBER = "8801625258542";
const WHATSAPP_DISPLAY = "+880 1625 258542";

const STATUS_COPY = {
  pending: {
    title: "Your account is waiting for approval",
    text: "Thank you for registering. Our team is reviewing your account, and we will email you as soon as it is approved.",
    help: "Want it approved faster, or have a question? Message us on WhatsApp.",
    chat: "Hello, my account is waiting for approval.",
  },
  rejected: {
    title: "Your account does not have access",
    text: "Your account is not active at the moment, so practice tests are locked. This can happen if a registration was not approved or if access has ended.",
    help: "To get or renew access, or if you think this is a mistake, contact us on WhatsApp.",
    chat: "Hello, I need help with access to my account.",
  },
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
          <AccessNotice status={user.status} email={user.email} />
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

function AccessNotice({ status, email }) {
  const copy = STATUS_COPY[status] ?? STATUS_COPY.rejected;
  const message = encodeURIComponent(`${copy.chat} My email is ${email}.`);

  return (
    <div className="mt-6 rounded-2xl border border-line bg-paper-raised p-5 sm:p-6">
      <div className="flex items-start gap-3">
        {status === "pending" ? (
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
        ) : (
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-clay" />
        )}
        <div>
          <p className="font-medium text-ink">{copy.title}</p>
          <p className="mt-1 text-sm text-muted">{copy.text}</p>
          <p className="mt-3 text-sm text-ink">{copy.help}</p>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}?text=${message}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 py-2.5 text-sm font-semibold text-[#0b2e17] transition hover:brightness-95"
            >
              <MessageCircle className="h-4 w-4" />
              Chat on WhatsApp
            </a>
            <span className="text-sm text-muted">{WHATSAPP_DISPLAY}</span>
          </div>

          <Link href="/demo" className="mt-4 inline-block text-sm font-medium text-indigo-deep underline">
            Try a free demo test
          </Link>
        </div>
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