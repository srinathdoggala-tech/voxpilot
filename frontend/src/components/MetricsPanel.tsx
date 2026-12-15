"use client";

import { useMemo } from "react";
import type { PipelineMetrics, LatencyMetrics, ProviderStatus } from "@/lib/types";

interface LatencyBadgeProps {
  label: string;
  value: number;
  unit?: string;
  trend?: "up" | "down" | "stable";
  threshold?: { warning: number; critical: number };
  icon?: React.ReactNode;
}

function LatencyBadge({
  label,
  value,
  unit = "ms",
  trend = "stable",
  threshold,
  icon,
}: LatencyBadgeProps) {
  const color = useMemo(() => {
    if (!threshold) return "var(--color-text)";
    if (value >= threshold.critical) return "var(--color-interrupt)";
    if (value >= threshold.warning) return "var(--color-signal)";
    return "var(--color-live)";
  }, [value, threshold]);

  const trendIcon = trend === "up" ? "▲" : trend === "down" ? "▼" : "●";
  const trendColor = trend === "up" ? "var(--color-interrupt)" : trend === "down" ? "var(--color-live)" : "var(--color-muted)";

  return (
    <div className="panel" style={{ padding: 16, minWidth: 140, flex: 1 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, marginBottom: 4 }}>
        <span className="text-label text-muted">{label}</span>
        {icon && <span style={{ color: "var(--color-muted)" }}>{icon}</span>}
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
        <span
          className="text-mono-lg"
          style={{
            color,
            fontWeight: 600,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {value.toFixed(value < 10 ? 1 : 0)}
        </span>
        <span className="text-mono-sm text-muted">{unit}</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 4 }}>
        <span className="text-mono-sm" style={{ color: trendColor }}>{trendIcon}</span>
        <span className="text-body-sm text-muted">
          {trend === "up" ? "slower" : trend === "down" ? "faster" : "stable"}
        </span>
      </div>
    </div>
  );
}

interface SparklinesProps {
  data: number[];
  color: string;
  width?: number;
  height?: number;
}

function Sparklines({ data, color, width = 120, height = 40 }: SparklinesProps) {
  if (data.length < 2) return null;

  const points = data.map((value, index) => {
    const x = (index / (data.length - 1)) * width;
    const y = height - (value / Math.max(...data, 1)) * height * 0.8;
    return `${x},${y}`;
  }).join(" ");

  const maxValue = Math.max(...data);
  const minValue = Math.min(...data);

  return (
    <svg width={width} height={height} style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id="spark-gradient" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={color} stopOpacity="0.6" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* Area */}
      <path
        d={`M0,${height} L${points} L${width},${height} Z`}
        fill="url(#spark-gradient)"
      />
      {/* Line */}
      <path
        d={`M${points}`}
        stroke={color}
        strokeWidth={2}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Latest point */}
      <circle
        cx={width}
        cy={height - (data[data.length - 1] / maxValue) * height * 0.8}
        r={3}
        fill={color}
      />
    </svg>
  );
}

interface MetricsPanelProps {
  metrics: PipelineMetrics | null;
  latencyHistory?: LatencyMetrics[];
  providers?: ProviderStatus[];
  compact?: boolean;
}

export function MetricsPanel({ metrics, latencyHistory = [], providers = [], compact = false }: MetricsPanelProps) {
  const latencyData = useMemo(() => ({
    stt: latencyHistory.map(m => m.stt_latency_ms),
    ttft: latencyHistory.map(m => m.llm_ttft_ms),
    ttfa: latencyHistory.map(m => m.tts_ttfa_ms),
    e2e: latencyHistory.map(m => m.e2e_total_latency_ms),
  }), [latencyHistory]);

  if (!metrics && latencyHistory.length === 0) {
    return (
      <div className="panel" style={{ padding: 24, textAlign: "center" }}>
        <span className="text-muted">No metrics available. Start a session to see live data.</span>
      </div>
    );
  }

  return (
    <div className="panel" style={{ padding: compact ? 16 : 24 }}>
      <div className="text-label text-muted" style={{ marginBottom: compact ? 12 : 16 }}>
        LIVE METRICS
      </div>

      {/* Primary Latency Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: compact ? "repeat(2, 1fr)" : "repeat(4, 1fr)",
          gap: 12,
          marginBottom: compact ? 16 : 24,
        }}
      >
        <LatencyBadge
          label="STT Latency"
          value={metrics?.stt_latency_ms ?? latencyData.stt[latencyData.stt.length - 1] ?? 0}
          threshold={{ warning: 100, critical: 200 }}
          trend={latencyData.stt.length > 1 && latencyData.stt[latencyData.stt.length - 1]! > latencyData.stt[latencyData.stt.length - 2]! ? "up" : "down"}
        />
        <LatencyBadge
          label="LLM TTFT"
          value={metrics?.llm_ttft_ms ?? latencyData.ttft[latencyData.ttft.length - 1] ?? 0}
          threshold={{ warning: 500, critical: 1000 }}
          trend={latencyData.ttft.length > 1 && latencyData.ttft[latencyData.ttft.length - 1]! > latencyData.ttft[latencyData.ttft.length - 2]! ? "up" : "down"}
        />
        <LatencyBadge
          label="TTS TTFA"
          value={metrics?.tts_ttfa_ms ?? latencyData.ttfa[latencyData.ttfa.length - 1] ?? 0}
          threshold={{ warning: 300, critical: 600 }}
          trend={latencyData.ttfa.length > 1 && latencyData.ttfa[latencyData.ttfa.length - 1]! > latencyData.ttfa[latencyData.ttfa.length - 2]! ? "up" : "down"}
        />
        <LatencyBadge
          label="E2E Turnaround"
          value={metrics?.e2e_total_latency_ms ?? latencyData.e2e[latencyData.e2e.length - 1] ?? 0}
          threshold={{ warning: 1000, critical: 2000 }}
          trend={latencyData.e2e.length > 1 && latencyData.e2e[latencyData.e2e.length - 1]! > latencyData.e2e[latencyData.e2e.length - 2]! ? "up" : "down"}
        />
      </div>

      {!compact && latencyHistory.length > 1 && (
        /* Sparklines */
        <div style={{ marginBottom: 24 }}>
          <div className="text-label text-muted" style={{ marginBottom: 12 }}>LATENCY TRENDS (last 20 turns)</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
            <div className="panel" style={{ padding: 16, minHeight: 80 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", marginBottom: 8 }}>
                <span className="text-body-sm" style={{ color: "#E8A838" }}>STT</span>
                <span className="text-mono-sm text-muted">{latencyData.stt[latencyData.stt.length - 1]?.toFixed(0)}ms</span>
              </div>
              <Sparklines data={latencyData.stt.slice(-20)} color="#E8A838" width={300} height={50} />
            </div>
            <div className="panel" style={{ padding: 16, minHeight: 80 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", marginBottom: 8 }}>
                <span className="text-body-sm" style={{ color: "#00D4AA" }}>LLM TTFT</span>
                <span className="text-mono-sm text-muted">{latencyData.ttft[latencyData.ttft.length - 1]?.toFixed(0)}ms</span>
              </div>
              <Sparklines data={latencyData.ttft.slice(-20)} color="#00D4AA" width={300} height={50} />
            </div>
            <div className="panel" style={{ padding: 16, minHeight: 80 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", marginBottom: 8 }}>
                <span className="text-body-sm" style={{ color: "#A855F7" }}>TTS TTFA</span>
                <span className="text-mono-sm text-muted">{latencyData.ttfa[latencyData.ttfa.length - 1]?.toFixed(0)}ms</span>
              </div>
              <Sparklines data={latencyData.ttfa.slice(-20)} color="#A855F7" width={300} height={50} />
            </div>
            <div className="panel" style={{ padding: 16, minHeight: 80 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", marginBottom: 8 }}>
                <span className="text-body-sm" style={{ color: "#E84D4D" }}>E2E</span>
                <span className="text-mono-sm text-muted">{latencyData.e2e[latencyData.e2e.length - 1]?.toFixed(0)}ms</span>
              </div>
              <Sparklines data={latencyData.e2e.slice(-20)} color="#E84D4D" width={300} height={50} />
            </div>
          </div>
        </div>
      )}

      {/* Counters */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: compact ? "repeat(3, 1fr)" : "repeat(4, 1fr)",
          gap: 12,
          paddingTop: compact ? 16 : 24,
          borderTop: "1px solid var(--color-border)",
        }}
      >
        <div className="panel" style={{ padding: 16, textAlign: "center" }}>
          <div className="text-mono-lg" style={{ color: "var(--color-text)", fontWeight: 600 }}>
            {metrics?.turns_completed ?? 0}
          </div>
          <div className="text-label text-muted">Turns</div>
        </div>
        <div className="panel" style={{ padding: 16, textAlign: "center" }}>
          <div className="text-mono-lg" style={{ color: "var(--color-interrupt)", fontWeight: 600 }}>
            {metrics?.interruptions ?? 0}
          </div>
          <div className="text-label text-muted">Interruptions</div>
        </div>
        <div className="panel" style={{ padding: 16, textAlign: "center" }}>
          <div className="text-mono-lg" style={{ color: "var(--color-live)", fontWeight: 600 }}>
            {metrics?.avg_e2e_ms?.toFixed(0) ?? "—"}
          </div>
          <div className="text-label text-muted">Avg E2E (ms)</div>
        </div>
        {!compact && (
          <div className="panel" style={{ padding: 16, textAlign: "center" }}>
            <div className="text-mono-lg" style={{ color: "var(--color-signal)", fontWeight: 600 }}>
              {providers.filter(p => p.status === "connected" || p.status === "streaming").length}
              / {providers.length}
            </div>
            <div className="text-label text-muted">Providers Live</div>
          </div>
        )}
      </div>

      {/* Provider Status */}
      {providers.length > 0 && !compact && (
        <div style={{ marginTop: 24 }}>
          <div className="text-label text-muted" style={{ marginBottom: 12 }}>PROVIDER STATUS</div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
              gap: 8,
            }}
          >
            {providers.map((provider) => (
              <div
                key={provider.name}
                className="panel"
                style={{
                  padding: 12,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <span
                  className={`status-dot ${
                    provider.status === "connected" || provider.status === "streaming"
                      ? "status-dot-live"
                      : provider.status === "connecting"
                      ? "status-dot-connecting"
                      : provider.status === "error"
                      ? "status-dot-error"
                      : "status-dot-standby"
                  }`}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span className="text-body-sm" style={{ fontWeight: 500 }}>{provider.name}</span>
                    {provider.model && (
                      <span className="text-mono-sm text-muted">{provider.model}</span>
                    )}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 2 }}>
                    <span className="text-label" style={{ color: 
                      provider.status === "connected" || provider.status === "streaming" ? "var(--color-live)" :
                      provider.status === "connecting" ? "var(--color-signal)" :
                      provider.status === "error" ? "var(--color-interrupt)" : "var(--color-muted)"
                    }}>
                      {provider.status.toUpperCase()}
                    </span>
                    {provider.latency_ms && (
                      <span className="text-mono-sm text-muted">{provider.latency_ms}ms</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}