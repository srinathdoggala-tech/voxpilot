"use client";

import { useRef, useEffect, useMemo, useCallback } from "react";
import type { TranscriptSegment } from "@/lib/types";

interface TranscriptStreamProps {
  segments: TranscriptSegment[];
  maxSegments?: number;
  onSegmentClick?: (segment: TranscriptSegment) => void;
  compact?: boolean;
}

const ROLE_COLORS = {
  user: "#E8A838",
  assistant: "#00D4AA",
  system: "#6A7580",
};

const ROLE_LABELS = {
  user: "YOU",
  assistant: "ASSISTANT",
  system: "SYSTEM",
};

export function TranscriptStream({
  segments,
  maxSegments = 100,
  onSegmentClick,
  compact = false,
}: TranscriptStreamProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const previousSegmentsRef = useRef<TranscriptSegment[]>([]);

  // Auto-scroll to bottom when new segments arrive (but not if user scrolled up)
  const scrollToBottom = useCallback(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, []);

  useEffect(() => {
    const hasNewSegments = segments.length > previousSegmentsRef.current.length;
    const lastSegment = segments[segments.length - 1];
    const prevLastSegment = previousSegmentsRef.current[previousSegmentsRef.current.length - 1];

    // Check if it's a genuinely new final segment (not just an interim update)
    const isNewFinalSegment = hasNewSegments &&
      lastSegment &&
      lastSegment.is_final &&
      (!prevLastSegment || lastSegment.id !== prevLastSegment.id);

    previousSegmentsRef.current = segments;

    if (isNewFinalSegment) {
      // Small delay to allow render
      requestAnimationFrame(() => {
        scrollToBottom();
      });
    }
  }, [segments, scrollToBottom]);

  const visibleSegments = useMemo(() => {
    return segments.slice(-maxSegments);
  }, [segments, maxSegments]);

  if (visibleSegments.length === 0) {
    return (
      <div className="panel" style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 300 }}>
        <div className="text-label text-muted" style={{ marginBottom: compact ? 8 : 16 }}>
          CONVERSATION STREAM
        </div>
        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ textAlign: "center", color: "var(--color-muted)" }}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: 12, opacity: 0.4 }}>
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <p className="text-body-sm">No conversation yet.</p>
            <p className="text-body-sm" style={{ marginTop: 4 }}>Start a session and speak or type.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="panel" style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 300 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: compact ? 8 : 16 }}>
        <span className="text-label text-muted">CONVERSATION STREAM</span>
        <span className="text-mono-sm text-muted">{visibleSegments.length} segments</span>
      </div>

      <div
        ref={containerRef}
        className="scrollbar-thin"
        style={{
          flex: 1,
          overflowY: "auto",
          paddingRight: 4,
        }}
        role="log"
        aria-live="polite"
        aria-label="Conversation transcript"
      >
        {visibleSegments.map((segment, index) => (
          <TranscriptSegmentItem
            key={segment.id}
            segment={segment}
            index={index}
            isLast={index === visibleSegments.length - 1}
            compact={compact}
            onClick={onSegmentClick}
          />
        ))}

        {/* Scroll anchor for auto-scroll */}
        <div id="scroll-anchor" style={{ height: 4 }} />
      </div>
    </div>
  );
}

interface TranscriptSegmentItemProps {
  segment: TranscriptSegment;
  index: number;
  isLast: boolean;
  compact: boolean;
  onClick?: (segment: TranscriptSegment) => void;
}

function TranscriptSegmentItem({
  segment,
  index,
  isLast,
  compact,
  onClick,
}: TranscriptSegmentItemProps) {
  const roleColor = ROLE_COLORS[segment.role];
  const roleLabel = ROLE_LABELS[segment.role];
  const isInterim = !segment.is_final;

  const formatTimestamp = (ts: number) => {
    const date = new Date(ts);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  };

  return (
    <div
      style={{
        display: "flex",
        gap: compact ? 10 : 12,
        padding: compact ? "8px 0" : "10px 0",
        borderBottom: index < 0 ? "none" : "1px solid var(--color-border)",
        opacity: isInterim ? 0.6 : 1,
        transition: "opacity 200ms ease-out",
      }}
      onClick={() => onClick?.(segment)}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onClick?.(segment); }}
    >
      {/* Timestamp + Role */}
      <div style={{ flexShrink: 0, minWidth: compact ? 90 : 110, textAlign: "right" }}>
        <div className="text-mono-sm" style={{ color: "var(--color-muted)" }}>
          {formatTimestamp(segment.timestamp)}
        </div>
        <div
          className="text-label"
          style={{
            color: roleColor,
            marginTop: 2,
            fontSize: compact ? "0.65rem" : "0.7rem",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {roleLabel}
        </div>
        {segment.interruption && (
          <div
            className="text-label"
            style={{
              color: "var(--color-interrupt)",
              marginTop: 2,
              fontSize: "0.6rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
              gap: 4,
            }}
          >
            ▲ INTERRUPTION
            {segment.interruption_at_ms && (
              <span className="text-mono-sm">@ {segment.interruption_at_ms}ms</span>
            )}
          </div>
        )}
      </div>

      {/* Message content */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            color: segment.role === "system" ? "var(--color-muted)" : "var(--color-text)",
            lineHeight: 1.55,
            fontSize: compact ? "0.875rem" : "0.9375rem",
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}
        >
          {segment.text}
        </div>

        {/* Metadata tags */}
        {(segment.agent_name || segment.rag_used || segment.model_used) && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 6,
              marginTop: 6,
            }}
          >
            {segment.agent_name && (
              <span
                className="text-mono-sm"
                style={{
                  background: "rgba(168, 85, 247, 0.15)",
                  color: "#A855F7",
                  border: "1px solid rgba(168, 85, 247, 0.3)",
                  padding: "2px 8px",
                  borderRadius: 4,
                }}
              >
                {segment.agent_name}
              </span>
            )}
            {segment.rag_used && (
              <span
                className="text-mono-sm"
                style={{
                  background: "rgba(0, 212, 170, 0.15)",
                  color: "#00D4AA",
                  border: "1px solid rgba(0, 212, 170, 0.3)",
                  padding: "2px 8px",
                  borderRadius: 4,
                }}
              >
                RAG
              </span>
            )}
            {segment.model_used && (
              <span
                className="text-mono-sm"
                style={{
                  background: "rgba(232, 168, 56, 0.15)",
                  color: "#E8A838",
                  border: "1px solid rgba(232, 168, 56, 0.3)",
                  padding: "2px 8px",
                  borderRadius: 4,
                }}
              >
                {segment.model_used}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}