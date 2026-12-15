"use client";

import { useEffect, useRef, useCallback, useMemo } from "react";
import type { LatencyMarker } from "@/lib/types";

interface WaveformCanvasProps {
  /** Audio samples for visualization (mono, normalized -1 to 1) */
  audioData: Float32Array | null;
  /** Latency markers to overlay on the waveform */
  latencyMarkers: LatencyMarker[];
  /** Whether the pipeline is live/connected */
  isLive: boolean;
  /** Whether currently recording user input */
  isRecording: boolean;
  /** Whether currently playing assistant audio */
  isPlaying: boolean;
  /** Canvas height (CSS pixels) - width is 100% of container */
  height?: number;
  /** Sample rate of incoming audio */
  sampleRate?: number;
}

const CANVAS_HEIGHT = 160;
const DPR = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;

export function WaveformCanvas({
  audioData,
  latencyMarkers,
  isLive,
  isRecording,
  isPlaying,
  height = CANVAS_HEIGHT,
  sampleRate = 16000,
}: WaveformCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const lastDrawTime = useRef(0);
  const idlePhase = useRef(0);
  const widthRef = useRef(0);

  // Pre-compute drawing constants
  const drawConfig = useMemo(() => ({
    centerY: height / 2,
    amplitude: height * 0.4,
    traceColor: isRecording ? "#E84D4D" : isPlaying ? "#E8A838" : "#E8A838",
    idleColor: "#E8A838",
    gridColor: "#24303E",
    markerColors: {
      stt: "#E8A838",
      llm_ttft: "#00D4AA",
      tts_ttfa: "#A855F7",
      e2e: "#E84D4D",
    } as Record<LatencyMarker["stage"], string>,
  }), [height, isRecording, isPlaying]);

  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const containerWidth = canvas.parentElement?.clientWidth || 0;
    if (containerWidth === 0) return;
    
    widthRef.current = containerWidth;
    canvas.width = containerWidth * DPR;
    canvas.height = height * DPR;
    canvas.style.width = `${containerWidth}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.scale(DPR, DPR);
    }
  }, [height]);

  const drawWaveform = useCallback((ctx: CanvasRenderingContext2D, time: number) => {
    const { centerY, amplitude, traceColor, idleColor, gridColor, markerColors } = drawConfig;
    const w = widthRef.current;
    const h = height;

    if (w === 0) return;

    // Clear
    ctx.clearRect(0, 0, w * DPR, h * DPR);

    // Draw subtle grid lines (time divisions)
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1 * DPR;
    ctx.setLineDash([4 * DPR, 4 * DPR]);
    for (let i = 1; i < 8; i++) {
      const x = (w / 8) * i * DPR;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h * DPR);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Center line
    ctx.strokeStyle = "#1A2430";
    ctx.lineWidth = 1 * DPR;
    ctx.beginPath();
    ctx.moveTo(0, centerY * DPR);
    ctx.lineTo(w * DPR, centerY * DPR);
    ctx.stroke();

    let x = 0;

    if (audioData && audioData.length > 0 && (isRecording || isPlaying)) {
      // Draw real audio data
      const samplesPerPixel = Math.max(1, audioData.length / w);
      ctx.lineWidth = 2 * DPR;
      ctx.strokeStyle = traceColor;

      // Create gradient for the trace
      const gradient = ctx.createLinearGradient(0, 0, w * DPR, 0);
      gradient.addColorStop(0, traceColor);
      gradient.addColorStop(1, isRecording ? "#E84D4D" : "#F0B848");
      ctx.strokeStyle = gradient;

      ctx.beginPath();
      x = 0;
      let first = true;

      for (let i = 0; i < audioData.length; i += samplesPerPixel) {
        const v = Math.max(-1, Math.min(1, audioData[i]));
        const y = centerY * DPR + v * amplitude * DPR;
        if (first) {
          ctx.moveTo(x * DPR, y);
          first = false;
        } else {
          ctx.lineTo(x * DPR, y);
        }
        x += 1;
      }
      ctx.stroke();
    } else if (isLive) {
      // Idle animated waveform - subtle sine wave
      ctx.lineWidth = 1.5 * DPR;
      const gradient = ctx.createLinearGradient(0, 0, w * DPR, 0);
      gradient.addColorStop(0, idleColor);
      gradient.addColorStop(0.5, "#B88828");
      gradient.addColorStop(1, "#886618");
      ctx.strokeStyle = gradient;

      ctx.beginPath();
      const sliceWidth = w / 120;
      x = 0;
      idlePhase.current += 0.02;

      for (let i = 0; i < 120; i++) {
        const v = Math.sin(i * 0.12 + idlePhase.current) * 0.15 +
                  Math.sin(i * 0.35 + idlePhase.current * 1.3) * 0.08 +
                  Math.sin(i * 0.05 + idlePhase.current * 0.7) * 0.05;
        const y = centerY * DPR + v * amplitude * DPR;
        if (i === 0) ctx.moveTo(x * DPR, y);
        else ctx.lineTo(x * DPR, y);
        x += sliceWidth;
      }
      ctx.stroke();
    } else {
      // Disconnected - flat line
      ctx.lineWidth = 1 * DPR;
      ctx.strokeStyle = "#1A2430";
      ctx.beginPath();
      ctx.moveTo(0, centerY * DPR);
      ctx.lineTo(w * DPR, centerY * DPR);
      ctx.stroke();
    }

    // Draw latency markers
    if (latencyMarkers.length > 0) {
      const timeWindowMs = (w / sampleRate) * 1000 * 0.5; // ~50% of canvas width in ms

      latencyMarkers.forEach((marker) => {
        // Map marker timestamp to x position relative to session start
        const markerAge = time - marker.timestamp;
        if (markerAge > timeWindowMs) return;

        // Use timestamp to position marker (fallback to stage order if timestamp is 0)
        const stageOrder = { stt: 0, llm_ttft: 1, tts_ttfa: 2, e2e: 3 };
        const order = stageOrder[marker.stage];
        let xPos: number;
        
        if (marker.timestamp > 0) {
          // Position based on actual timestamp relative to session
          const sessionStart = time - timeWindowMs * 2; // approximate
          const relativeTime = marker.timestamp - sessionStart;
          xPos = Math.max(0, Math.min(w, (relativeTime / (timeWindowMs * 2)) * w));
        } else {
          // Fallback: distribute by stage order
          xPos = (w / 4) * (order + 1);
        }

        const color = markerColors[marker.stage];
        const radius = 6 * DPR;

        // Marker dot on center line
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(xPos * DPR, centerY * DPR, radius, 0, Math.PI * 2);
        ctx.fill();

        // Vertical line up/down from center
        ctx.strokeStyle = color;
        ctx.lineWidth = 2 * DPR;
        ctx.setLineDash([4 * DPR, 4 * DPR]);
        ctx.beginPath();
        ctx.moveTo(xPos * DPR, centerY * DPR - amplitude * DPR);
        ctx.lineTo(xPos * DPR, centerY * DPR + amplitude * DPR);
        ctx.stroke();
        ctx.setLineDash([]);

        // Label
        ctx.fillStyle = color;
        ctx.font = `500 ${11 * DPR}px "JetBrains Mono", monospace`;
        ctx.textAlign = "center";
        const label = `${marker.stage.toUpperCase()} ${marker.value_ms.toFixed(0)}ms`;
        ctx.fillText(label, xPos * DPR, (centerY - amplitude * 1.2) * DPR);

        // Value badge background
        const metrics = ctx.measureText(label);
        const badgePadding = 6 * DPR;
        ctx.fillStyle = "rgba(8, 12, 15, 0.9)";
        ctx.fillRect(
          xPos * DPR - metrics.width / 2 - badgePadding,
          (centerY - amplitude * 1.35) * DPR,
          metrics.width + badgePadding * 2,
          18 * DPR
        );
        ctx.fillStyle = color;
        ctx.fillText(label, xPos * DPR, (centerY - amplitude * 1.2) * DPR);
      });
    }
  }, [audioData, latencyMarkers, isLive, isRecording, isPlaying, height, sampleRate, drawConfig]);

  const renderLoop = useCallback((time: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Throttle to ~60fps
    if (time - lastDrawTime.current < 16) {
      animationRef.current = requestAnimationFrame(renderLoop);
      return;
    }
    lastDrawTime.current = time;

    drawWaveform(ctx, time);
    animationRef.current = requestAnimationFrame(renderLoop);
  }, [drawWaveform]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Initial resize
    resizeCanvas();

    // Set up ResizeObserver for responsive width
    const resizeObserver = new ResizeObserver(() => {
      resizeCanvas();
    });
    resizeObserver.observe(canvas.parentElement!);

    animationRef.current = requestAnimationFrame(renderLoop);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      resizeObserver.disconnect();
    };
  }, [resizeCanvas, renderLoop]);

  return (
    <canvas
      ref={canvasRef}
      className="waveform-canvas"
      height={height}
      style={{ width: "100%" }}
      aria-label="Real-time audio waveform with latency markers"
      role="img"
    />
  );
}