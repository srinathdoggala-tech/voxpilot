"use client";

import type { SessionInfo, AgentState } from "@/lib/types";

interface SessionHeaderProps {
  session: SessionInfo | null;
  agentState: AgentState;
  onDisconnect: () => void;
  onConnect?: (host: string) => void;
  backendHost?: string;
}

const STATE_LABELS: Record<AgentState, string> = {
  idle: "IDLE",
  listening: "LISTENING",
  thinking: "PROCESSING",
  speaking: "SPEAKING",
  error: "ERROR",
};

const STATE_COLORS: Record<AgentState, string> = {
  idle: "var(--color-muted)",
  listening: "var(--color-interrupt)",
  thinking: "var(--color-signal)",
  speaking: "var(--color-live)",
  error: "var(--color-interrupt)",
};

export function SessionHeader({
  session,
  agentState,
  onDisconnect,
  onConnect,
  backendHost = "localhost:8000",
}: SessionHeaderProps) {
  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60).toString().padStart(2, "0");
    const secs = (seconds % 60).toString().padStart(2, "0");
    return `${mins}:${secs}`;
  };

  const isConnected = session?.status === "connected";

  return (
    <header className="panel" style={{ padding: "12px 16px", position: "sticky", top: 0, zIndex: 100 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
        {/* Brand */}
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{
            width: 36,
            height: 36,
            borderRadius: 8,
            background: "linear-gradient(135deg, var(--color-signal), #B88828)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#080C0F" strokeWidth="2.5">
              <path d="M12 2a10 10 0 0 1 10 10c0 4.4-3.6 8-8 8a8.5 8.5 0 0 1-5-1.5" />
              <path d="M12 16a4 4 0 0 0 4-4" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </div>
          <div>
            <h1 className="text-display-sm font-display" style={{ color: "var(--color-text)" }}>
              VoxPilot
            </h1>
            <span className="text-label text-muted">Real-time Voice AI Observatory</span>
          </div>
        </div>

        {/* Connection Status & Backend */}
        <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          {/* Backend Host Input */}
          {onConnect && (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span className="text-label text-muted">BACKEND</span>
              <input
                type="text"
                value={backendHost}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {}}
                onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => e.key === "Enter" && onConnect(e.currentTarget.value)}
                className="input input-mono"
                style={{ width: 200 }}
                placeholder="localhost:8000"
                disabled={isConnected}
                readOnly
              />
            </div>
          )}

          {/* Session Status */}
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span
                className={`status-dot ${
                  session?.status === "connected" ? "status-dot-live" :
                  session?.status === "connecting" ? "status-dot-connecting" :
                  session?.status === "error" ? "status-dot-error" : "status-dot-standby"
                }`}
              />
              <span className="text-body-sm" style={{ color: 
                session?.status === "connected" ? "var(--color-live)" :
                session?.status === "connecting" ? "var(--color-signal)" :
                session?.status === "error" ? "var(--color-interrupt)" : "var(--color-muted)"
              }}>
                {session?.status?.toUpperCase() ?? "DISCONNECTED"}
              </span>
            </div>

            {isConnected && session && (
              <>
                <span className="text-mono-sm text-muted" style={{ padding: "0 8", borderLeft: "1px solid var(--color-border)" }}>
                  SESSION {session.id.slice(0, 8).toUpperCase()}
                </span>
                <span className="text-mono-lg" style={{ color: "var(--color-signal)", fontVariantNumeric: "tabular-nums" }}>
                  {formatDuration(session.duration_seconds)}
                </span>
              </>
            )}
          </div>

          {/* Agent State */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "6px 12px",
              background: "rgba(8, 12, 15, 0.6)",
              border: `1px solid ${STATE_COLORS[agentState]}`,
              borderRadius: 6,
            }}
          >
            <span
              className="status-dot"
              style={{
                backgroundColor: STATE_COLORS[agentState],
                boxShadow: agentState !== "idle" ? `0 0 8px ${STATE_COLORS[agentState]}` : "none",
              }}
            />
            <span className="text-label" style={{ color: STATE_COLORS[agentState] }}>
              {STATE_LABELS[agentState]}
            </span>
          </div>

          {/* Actions */}
          <div style={{ display: "flex", gap: 8 }}>
            {isConnected ? (
              <button
                onClick={onDisconnect}
                className="btn btn-danger btn-sm"
                style={{ padding: "8px 16px" }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="6" y="6" width="12" height="12" rx="2" />
                </svg>
                End Session
              </button>
            ) : onConnect ? (
              <button
                onClick={() => onConnect(backendHost)}
                className="btn btn-primary btn-sm"
                style={{ padding: "8px 16px" }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                  <polyline points="15 3 21 3 21 9" />
                  <line x1="10" y1="14" x2="21" y2="3" />
                </svg>
                Start Session
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Provider badges when connected */}
      {isConnected && session?.providers && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--color-border)" }}>
          {Object.entries(session.providers).map(([type, name]) => (
            <span
              key={type}
              className="text-mono-sm"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "4px 10px",
                background: "rgba(16, 185, 129, 0.1)",
                border: "1px solid rgba(16, 185, 129, 0.2)",
                borderRadius: 6,
                color: "var(--color-live)",
              }}
            >
              <span className="status-dot status-dot-live" style={{ width: 6, height: 6 }} />
              {type.toUpperCase()}: {name}
            </span>
          ))}
        </div>
      )}
    </header>
  );
}