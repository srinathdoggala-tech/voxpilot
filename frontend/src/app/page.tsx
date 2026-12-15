"use client";

import { useState, useCallback } from "react";
import { WaveformCanvas } from "@/components/WaveformCanvas";
import { PipelineTopology } from "@/components/PipelineTopology";
import { MetricsPanel } from "@/components/MetricsPanel";
import { TranscriptStream } from "@/components/TranscriptStream";
import { SessionHeader } from "@/components/SessionHeader";
import { useVoxPilot } from "@/lib/useVoxPilot";

export default function PipelineObservatory() {
  const [backendHost, setBackendHost] = useState("localhost:8000");
  const [showKnowledgePanel, setShowKnowledgePanel] = useState(false);
  const [docTitle, setDocTitle] = useState("");
  const [docContent, setDocContent] = useState("");
  const [ingestStatus, setIngestStatus] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const {
    session,
    isConnected,
    isConnecting,
    connectionError,
    agentState,
    isRecording,
    isPlaying,
    metrics,
    latencyHistory,
    providers,
    pipelineNodes,
    pipelineEdges,
    activePath,
    transcript,
    audioData,
    latencyMarkers,
    connect,
    disconnect,
    startRecording,
    stopRecording,
    sendTextTurn,
    sendInterruption,
    ingestKnowledge: ingestKnowledgeHook,
  } = useVoxPilot({
    backendHost,
    onSessionStart: (providers) => {
      console.log("Session started with providers:", providers);
    },
    onError: (error) => {
      console.error("VoxPilot error:", error);
    },
  });

  const handleConnect = useCallback(() => {
    connect();
  }, [connect]);

  const handleDisconnect = useCallback(() => {
    disconnect();
  }, [disconnect]);

  const handleSendText = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    // Text input handled by separate component
  }, []);

  const handleIngestKnowledge = useCallback(async () => {
    if (!docTitle.trim() || !docContent.trim()) {
      setIngestStatus({ type: "error", message: "Please fill in both title and content." });
      return;
    }
    setIngestStatus({ type: "success", message: "Ingesting..." });
    try {
      ingestKnowledgeHook(docTitle.trim(), docContent.trim());
      setIngestStatus({ type: "success", message: "Document queued for ingestion." });
      setDocTitle("");
      setDocContent("");
      setShowKnowledgePanel(false);
    } catch {
      setIngestStatus({ type: "error", message: "Failed to queue document." });
    }
  }, [docTitle, docContent, ingestKnowledgeHook]);

  return (
    <div className="bg-void min-h-screen text-text font-ui">
      <SessionHeader
        session={session}
        agentState={agentState}
        onDisconnect={handleDisconnect}
        onConnect={handleConnect}
        backendHost={backendHost}
      />

      <main className="container-wide mx-auto px-4 py-6">
        {/* Error banner */}
        {connectionError && (
          <div
            className="mb-4 p-3 rounded-lg border flex items-center justify-between"
            style={{
              background: "rgba(232, 77, 77, 0.1)",
              borderColor: "rgba(232, 77, 77, 0.3)",
            }}
            role="alert"
          >
            <span className="text-body-sm" style={{ color: "var(--color-interrupt)" }}>
              {connectionError}
            </span>
            <button
              onClick={() => setBackendHost("localhost:8000")}
              className="btn btn-ghost btn-sm"
            >
              Retry
            </button>
          </div>
        )}

        {/* Primary View: Waveform + Pipeline + Metrics */}
        <div className="grid gap-6">
          {/* Waveform Canvas - The Hero Element */}
          <section className="panel relative overflow-hidden" style={{ padding: 0 }}>
            <div className="border-b" style={{ borderColor: "var(--color-border)", padding: "16px" }}>
              <div className="flex items-center justify-between">
                <span className="text-label text-muted">LIVE WAVEFORM</span>
                <div className="flex items-center gap-3">
                  <span
                    className={`status-dot ${
                      isRecording ? "status-dot-recording" :
                      isPlaying ? "status-dot-live" :
                      isConnected ? "status-dot-standby" : "status-dot-standby"
                    }`}
                    style={{ width: 8, height: 8 }}
                  />
                  <span className="text-label" style={{ color:
                    isRecording ? "var(--color-interrupt)" :
                    isPlaying ? "var(--color-live)" : "var(--color-muted)"
                  }}>
                    {isRecording ? "RECORDING" : isPlaying ? "PLAYING" : isConnected ? "LIVE" : "IDLE"}
                  </span>
                </div>
              </div>
            </div>
            <div className="relative" style={{ height: 160, width: "100%" }}>
              <WaveformCanvas
                audioData={audioData}
                latencyMarkers={latencyMarkers}
                isLive={isConnected}
                isRecording={isRecording}
                isPlaying={isPlaying}
                sampleRate={16000}
                height={160}
              />
              {/* Overlay status text */}
              <div
                className="absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap pointer-events-none"
                style={{
                  padding: "6px 14px",
                  background: "rgba(8, 12, 15, 0.8)",
                  border: "1px solid var(--color-border)",
                  borderRadius: 20,
                  fontSize: "0.8rem",
                  color: "var(--color-muted)",
                }}
              >
                {isRecording
                  ? "🔴 Recording… release to send"
                  : isPlaying
                  ? "▶ Playing assistant response…"
                  : isConnected
                  ? "Session active — hold mic button to speak"
                  : "Press \"Start Session\" to connect"}
              </div>
            </div>
          </section>

          {/* Pipeline Topology + Metrics Grid */}
          <div className="grid gap-6 grid-cols-1 lg:grid-cols-2">
            <section>
              <PipelineTopology
                nodes={pipelineNodes}
                edges={pipelineEdges}
                activePath={activePath}
                compact={false}
              />
            </section>

            <section>
              <MetricsPanel
                metrics={metrics}
                latencyHistory={latencyHistory}
                providers={providers}
                compact={false}
              />
            </section>
          </div>

          {/* Transcript Stream + Controls */}
          <div className="grid gap-6 grid-cols-1 xl:grid-cols-[1fr_380px]">
            <section className="min-h-[500px]">
              <TranscriptStream
                segments={transcript}
                maxSegments={100}
                compact={false}
              />
            </section>

            <section className="flex flex-col gap-4">
              {/* Controls Panel */}
              <div className="panel" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
                <span className="text-label text-muted">SESSION CONTROLS</span>

                {/* Push-to-talk button */}
                <button
                  onMouseDown={startRecording}
                  onTouchStart={(e) => { e.preventDefault(); startRecording(); }}
                  onMouseUp={stopRecording}
                  onTouchEnd={(e) => { e.preventDefault(); stopRecording(); }}
                  onMouseLeave={stopRecording}
                  disabled={!isConnected || isRecording}
                  className={`btn btn-lg ${isRecording ? "animate-mic-pulse" : ""}`}
                  style={{
                    width: "100%",
                    padding: "16px 24px",
                    fontSize: "1rem",
                    background: isRecording
                      ? "linear-gradient(135deg, #7F1D1D, #991B1B)"
                      : "linear-gradient(135deg, var(--color-surface), var(--color-elevated))",
                    border: isRecording
                      ? "2px solid var(--color-interrupt)"
                      : "1px solid var(--color-border)",
                    color: "var(--color-text)",
                    boxShadow: isRecording
                      ? "0 0 24px rgba(232, 77, 77, 0.4)"
                      : "none",
                    transition: "all 150ms ease-out",
                  }}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mr-2">
                    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                    <line x1="12" y1="19" x2="12" y2="22" />
                  </svg>
                  {isRecording ? "RELEASE TO SEND" : "HOLD TO SPEAK"}
                </button>

                {/* Barge-in button */}
                <button
                  onClick={sendInterruption}
                  disabled={!isConnected || !isPlaying}
                  className="btn btn-danger btn-lg w-full"
                  style={{ padding: "12px 24px" }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mr-2">
                    <rect x="6" y="4" width="4" height="16" />
                    <rect x="14" y="4" width="4" height="16" />
                  </svg>
                  BARGE-IN (INTERRUPT)
                </button>

                {/* Text input fallback */}
                <div className="flex gap-2 mt-2">
                  <input
                    type="text"
                    placeholder="Or type a message…"
                    className="input flex-1"
                    disabled={!isConnected}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && e.currentTarget.value.trim()) {
                        sendTextTurn(e.currentTarget.value.trim());
                        e.currentTarget.value = "";
                      }
                    }}
                  />
                  <button
                    onClick={(e) => {
                      const input = e.currentTarget.parentElement?.querySelector("input") as HTMLInputElement;
                      if (input?.value.trim()) {
                        sendTextTurn(input.value.trim());
                        input.value = "";
                      }
                    }}
                    disabled={!isConnected}
                    className="btn btn-secondary whitespace-nowrap"
                  >
                    SEND
                  </button>
                </div>

                {/* Knowledge ingest toggle */}
                <button
                  onClick={() => setShowKnowledgePanel(!showKnowledgePanel)}
                  className="btn btn-ghost w-full justify-start"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mr-2">
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                  </svg>
                  {showKnowledgePanel ? "HIDE KNOWLEDGE INGEST" : "INGEST KNOWLEDGE DOCUMENT"}
                </button>
              </div>

              {/* Knowledge Ingest Panel */}
              {showKnowledgePanel && (
                <div className="panel p-4">
                  <span className="text-label text-muted block mb-3">
                    INGEST KNOWLEDGE DOCUMENT
                  </span>
                  <div className="flex flex-col gap-3">
                    <input
                      type="text"
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      placeholder="Document title…"
                      className="input"
                    />
                    <textarea
                      value={docContent}
                      onChange={(e) => setDocContent(e.target.value)}
                      placeholder="Paste document content here…"
                      className="input"
                      style={{ minHeight: 120, resize: "vertical", fontFamily: "inherit" }}
                      rows={6}
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={handleIngestKnowledge}
                        className="btn btn-primary flex-1"
                      >
                        INGEST DOCUMENT
                      </button>
                      <button
                        onClick={() => { setShowKnowledgePanel(false); setIngestStatus(null); }}
                        className="btn btn-ghost"
                      >
                        CANCEL
                      </button>
                    </div>
                    {ingestStatus && (
                      <div
                        className="text-body-sm p-2 rounded"
                        style={{
                          color: ingestStatus.type === "success" ? "var(--color-live)" : "var(--color-interrupt)",
                          background: ingestStatus.type === "success"
                            ? "rgba(0, 212, 170, 0.1)"
                            : "rgba(232, 77, 77, 0.1)",
                          border: ingestStatus.type === "success"
                            ? "1px solid rgba(0, 212, 170, 0.2)"
                            : "1px solid rgba(232, 77, 77, 0.2)",
                        }}
                      >
                        {ingestStatus.message}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}