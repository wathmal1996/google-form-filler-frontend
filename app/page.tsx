"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  startFilling,
  stopSession,
  subscribeProgress,
  startAuth,
  finishAuth,
  type ProgressEvent,
} from "@/lib/api";
import {
  Play,
  Square,
  KeyRound,
  Link,
  Hash,
  MessageSquareText,
  Terminal,
  CheckCircle2,
  XCircle,
  Loader2,
  ChevronDown,
  Sparkles,
} from "lucide-react";

type AppStatus = "idle" | "running" | "completed" | "error" | "stopped";

// ── Preset prompt templates ────────────────────────────────────────
const PRESETS = [
  {
    label: "Farming + Male",
    prompt:
      "fill occupation only with farming. gender should always male. never use \"Other\" option as answer.",
  },
  {
    label: "All Neutral (3)",
    prompt:
      'for option buttons that have values 1,2,3,4,5 only select 3 as answer. never use "Other" option.',
  },
  {
    label: "Positive Bias (4-5)",
    prompt:
      'for scale questions, mostly select 4 or 5. never use "Other" option as answer.',
  },
  {
    label: "Random (no constraints)",
    prompt: 'fill all questions randomly. never use "Other" option as answer.',
  },
];

export default function Dashboard() {
  // ── Form config state ────────────────────────────────────────────
  const [formUrl, setFormUrl] = useState("");
  const [prompt, setPrompt] = useState("");
  const [submissionCount, setSubmissionCount] = useState(100);

  // ── Runtime state ────────────────────────────────────────────────
  const [status, setStatus] = useState<AppStatus>("idle");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [completed, setCompleted] = useState(0);
  const [total, setTotal] = useState(0);

  // ── Auth state ───────────────────────────────────────────────────
  const [authSessionId, setAuthSessionId] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<"idle" | "waiting" | "done">("idle");

  // ── Refs ─────────────────────────────────────────────────────────
  const logEndRef = useRef<HTMLDivElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  // Auto-scroll logs
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  // Cleanup SSE on unmount
  useEffect(() => {
    return () => {
      eventSourceRef.current?.close();
    };
  }, []);

  // ── Handlers ─────────────────────────────────────────────────────

  const handleStart = useCallback(async () => {
    if (!formUrl.trim()) return;
    if (!prompt.trim()) return;

    setLogs([]);
    setCompleted(0);
    setTotal(submissionCount);
    setStatus("running");

    try {
      const { session_id } = await startFilling(formUrl, prompt, submissionCount);
      setSessionId(session_id);

      // Subscribe to progress stream
      const es = subscribeProgress(
        session_id,
        (event: ProgressEvent) => {
          if (event.type === "log" && event.message) {
            if (event.message.includes("[SELECTED]")) {
              console.log("[selected-answer]", event.message);
            }
            setLogs((prev) => [...prev, event.message!]);
            if (event.completed !== undefined) setCompleted(event.completed);
            if (event.status) setStatus(event.status as AppStatus);
          }
          if (event.type === "done") {
            setStatus((event.status as AppStatus) || "completed");
            if (event.completed !== undefined) setCompleted(event.completed);
          }
        },
        () => {
          setStatus("error");
          setLogs((prev) => [...prev, "Connection to server lost."]);
        }
      );

      eventSourceRef.current = es;
    } catch (err) {
      setStatus("error");
      setLogs((prev) => [...prev, `Failed to start: ${err}`]);
    }
  }, [formUrl, prompt, submissionCount]);

  const handleStop = useCallback(async () => {
    if (sessionId) {
      await stopSession(sessionId);
      setStatus("stopped");
    }
  }, [sessionId]);

  const handleAuth = useCallback(async () => {
    try {
      setAuthStatus("waiting");
      const { auth_session_id } = await startAuth();
      setAuthSessionId(auth_session_id);
    } catch (err) {
      setAuthStatus("idle");
      setLogs((prev) => [...prev, `Auth failed: ${err}`]);
    }
  }, []);

  const handleAuthDone = useCallback(async () => {
    if (authSessionId) {
      await finishAuth(authSessionId);
      setAuthStatus("done");
      setAuthSessionId(null);
    }
  }, [authSessionId]);

  const applyPreset = useCallback((presetPrompt: string) => {
    setPrompt(presetPrompt);
  }, []);

  // ── Derived state ────────────────────────────────────────────────
  const isRunning = status === "running";
  const canStart = !isRunning && formUrl.trim() && prompt.trim();
  const progressPercent = total > 0 ? Math.round((completed / total) * 100) : 0;

  // ── Render ───────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-blue-600 rounded-lg flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-slate-900">Form Filler</h1>
              <p className="text-xs text-slate-500">Google Form Automation</p>
            </div>
          </div>

          {/* Auth button */}
          <div className="flex items-center gap-3">
            {authStatus === "done" && (
              <span className="flex items-center gap-1.5 text-sm text-green-600">
                <CheckCircle2 className="w-4 h-4" />
                Authenticated
              </span>
            )}
            {authStatus === "waiting" ? (
              <button
                onClick={handleAuthDone}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                Done Logging In
              </button>
            ) : (
              <button
                onClick={handleAuth}
                disabled={authStatus === "done"}
                className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-200 transition-colors disabled:opacity-50"
              >
                <KeyRound className="w-4 h-4" />
                {authStatus === "done" ? "Authenticated" : "Google Auth"}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        {/* ── Configuration Card ────────────────────────────────── */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wide">
              Configuration
            </h2>
          </div>

          <div className="p-6 space-y-5">
            {/* Form URL */}
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700 mb-2">
                <Link className="w-4 h-4 text-slate-400" />
                Google Form URL
              </label>
              <input
                type="url"
                value={formUrl}
                onChange={(e) => setFormUrl(e.target.value)}
                placeholder="https://docs.google.com/forms/d/e/..."
                disabled={isRunning}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 transition"
              />
            </div>

            {/* Submission count */}
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700 mb-2">
                <Hash className="w-4 h-4 text-slate-400" />
                Number of Submissions
              </label>
              <input
                type="number"
                value={submissionCount}
                onChange={(e) =>
                  setSubmissionCount(Math.max(1, parseInt(e.target.value) || 1))
                }
                min={1}
                max={10000}
                disabled={isRunning}
                className="w-32 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 transition"
              />
            </div>

            {/* Prompt */}
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700 mb-2">
                <MessageSquareText className="w-4 h-4 text-slate-400" />
                Filling Instructions
              </label>

              {/* Preset chips */}
              <div className="flex flex-wrap gap-2 mb-3">
                {PRESETS.map((p) => (
                  <button
                    key={p.label}
                    onClick={() => applyPreset(p.prompt)}
                    disabled={isRunning}
                    className="px-3 py-1.5 bg-blue-50 text-blue-700 text-xs font-medium rounded-full hover:bg-blue-100 transition-colors disabled:opacity-50 border border-blue-200"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={4}
                disabled={isRunning}
                placeholder='e.g. fill occupation only with farming. gender should always male. never use "Other" option.'
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 resize-none transition"
              />
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-3 pt-2">
              {isRunning ? (
                <button
                  onClick={handleStop}
                  className="flex items-center gap-2 px-6 py-2.5 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 transition-colors"
                >
                  <Square className="w-4 h-4" />
                  Stop
                </button>
              ) : (
                <button
                  onClick={handleStart}
                  disabled={!canStart}
                  className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Play className="w-4 h-4" />
                  Start Filling
                </button>
              )}

              {/* Status badge */}
              {status !== "idle" && (
                <StatusBadge status={status} completed={completed} total={total} />
              )}
            </div>
          </div>
        </div>

        {/* ── Progress Card ─────────────────────────────────────── */}
        {(logs.length > 0 || isRunning) && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-slate-400" />
                <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wide">
                  Progress Log
                </h2>
              </div>

              {total > 0 && (
                <span className="text-xs text-slate-500 font-mono">
                  {completed}/{total} ({progressPercent}%)
                </span>
              )}
            </div>

            {/* Progress bar */}
            {total > 0 && (
              <div className="w-full bg-slate-100 h-1">
                <div
                  className="bg-blue-600 h-1 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            )}

            {/* Log lines */}
            <div className="log-container max-h-96 overflow-y-auto p-4 font-mono text-xs">
              {logs.map((line, idx) => (
                <LogLine key={idx} line={line} />
              ))}

              {isRunning && (
                <div className="flex items-center gap-2 text-blue-500 mt-1">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>Processing...</span>
                </div>
              )}
              <div ref={logEndRef} />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

// ── Sub-components ─────────────────────────────────────────────────

function StatusBadge({
  status,
  completed,
  total,
}: {
  status: AppStatus;
  completed: number;
  total: number;
}) {
  const configs: Record<AppStatus, { color: string; icon: React.ReactNode; label: string }> = {
    idle: { color: "bg-slate-100 text-slate-600", icon: null, label: "Idle" },
    running: {
      color: "bg-blue-50 text-blue-700 border-blue-200",
      icon: <Loader2 className="w-3.5 h-3.5 animate-spin" />,
      label: `Running ${completed}/${total}`,
    },
    completed: {
      color: "bg-green-50 text-green-700 border-green-200",
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
      label: `Completed ${completed}/${total}`,
    },
    error: {
      color: "bg-red-50 text-red-700 border-red-200",
      icon: <XCircle className="w-3.5 h-3.5" />,
      label: "Error",
    },
    stopped: {
      color: "bg-amber-50 text-amber-700 border-amber-200",
      icon: <Square className="w-3.5 h-3.5" />,
      label: `Stopped at ${completed}/${total}`,
    },
  };

  const cfg = configs[status];
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border ${cfg.color}`}>
      {cfg.icon}
      {cfg.label}
    </span>
  );
}

function LogLine({ line }: { line: string }) {
  // Color-code different log types
  let className = "text-slate-600 leading-relaxed py-0.5";

  if (line.startsWith("---")) {
    className = "text-blue-600 font-semibold mt-3 mb-1";
  } else if (line.includes("[RULE]")) {
    className = "text-purple-600 py-0.5";
  } else if (line.includes("[SELECTED]")) {
    className = "text-cyan-700 font-medium py-0.5";
  } else if (line.includes("WARNING")) {
    className = "text-amber-600 py-0.5";
  } else if (line.includes("ERROR")) {
    className = "text-red-600 font-medium py-0.5";
  } else if (line.includes("Submitted") || line.includes("completed")) {
    className = "text-green-600 py-0.5";
  } else if (line.trim().startsWith("A:")) {
    className = "text-slate-500 pl-6 py-0.5";
  }

  return <div className={className}>{line}</div>;
}
