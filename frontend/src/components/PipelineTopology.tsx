"use client";

import { useMemo, useRef, useEffect, useState } from "react";
import type { PipelineNode, PipelineEdge } from "@/lib/types";

const NODE_RADIUS = 28;
const NODE_SPACING_X = 200;
const NODE_SPACING_Y = 100;

const NODE_TYPE_STYLES: Record<PipelineNode["type"], { color: string; label: string; shape: "circle" | "diamond" | "hexagon" }> = {
  input: { color: "#00D4AA", label: "INPUT", shape: "circle" },
  processor: { color: "#E8A838", label: "PROC", shape: "hexagon" },
  output: { color: "#00D4AA", label: "OUTPUT", shape: "circle" },
  router: { color: "#A855F7", label: "ROUTER", shape: "diamond" },
  agent: { color: "#E84D4D", label: "AGENT", shape: "hexagon" },
};

const STATUS_COLORS = {
  idle: "#6A7580",
  active: "#E8A838",
  processing: "#00D4AA",
  error: "#E84D4D",
};

interface PipelineTopologyProps {
  nodes: PipelineNode[];
  edges: PipelineEdge[];
  activePath: string[]; // Node IDs in the active data flow path
  onNodeClick?: (node: PipelineNode) => void;
  compact?: boolean;
}

export function PipelineTopology({
  nodes,
  edges,
  activePath,
  onNodeClick,
  compact = false,
}: PipelineTopologyProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 400 });

  // Compute layout positions
  const layout = useMemo(() => {
    const grouped = nodes.reduce<Record<string, PipelineNode[]>>((acc, node) => {
      const typeOrder = { input: 0, processor: 1, router: 2, agent: 3, output: 4 };
      const type = node.type;
      if (!acc[type]) acc[type] = [];
      acc[type].push(node);
      return acc;
    }, {});

    const typeOrder = ["input", "processor", "router", "agent", "output"];
    const positions: Record<string, { x: number; y: number }> = {};

    typeOrder.forEach((type, colIndex) => {
      const typeNodes = grouped[type] || [];
      const startY = (dimensions.height - (typeNodes.length - 1) * NODE_SPACING_Y) / 2;
      typeNodes.forEach((node, rowIndex) => {
        positions[node.id] = {
          x: 80 + colIndex * NODE_SPACING_X,
          y: startY + rowIndex * NODE_SPACING_Y,
        };
      });
    });

    return positions;
  }, [nodes, dimensions]);

  // Handle resize
  useEffect(() => {
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setDimensions({
          width: entry.contentRect.width,
          height: Math.max(300, entry.contentRect.height),
        });
      }
    });

    if (svgRef.current) {
      resizeObserver.observe(svgRef.current);
    }
    return () => resizeObserver.disconnect();
  }, []);

  // Determine if a node is on the active path
  const isNodeActive = (nodeId: string) => activePath.includes(nodeId);

  // Determine if an edge is on the active path
  const isEdgeActive = (edge: PipelineEdge) =>
    activePath.includes(edge.from) && activePath.includes(edge.to);

  const drawNodeShape = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    shape: "circle" | "diamond" | "hexagon",
    radius: number,
    fillColor: string,
    strokeColor: string,
    isActive: boolean
  ) => {
    ctx.beginPath();
    switch (shape) {
      case "circle":
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        break;
      case "diamond":
        ctx.moveTo(x, y - radius);
        ctx.lineTo(x + radius, y);
        ctx.lineTo(x, y + radius);
        ctx.lineTo(x - radius, y);
        ctx.closePath();
        break;
      case "hexagon":
        for (let i = 0; i < 6; i++) {
          const angle = (Math.PI / 3) * i - Math.PI / 6;
          const px = x + radius * Math.cos(angle);
          const py = y + radius * Math.sin(angle);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        break;
    }

    // Fill
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, fillColor);
    gradient.addColorStop(1, fillColor + "CC");
    ctx.fillStyle = gradient;
    ctx.fill();

    // Stroke
    ctx.strokeStyle = isActive ? "#E8A838" : strokeColor;
    ctx.lineWidth = isActive ? 3 : 1.5;
    ctx.stroke();

    // Active pulse ring
    if (isActive) {
      ctx.strokeStyle = "#E8A838";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(x, y, radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  };

  return (
    <div className="panel" style={{ minHeight: compact ? 280 : 400 }}>
      <div className="text-label text-muted" style={{ marginBottom: 12 }}>
        PIPELINE TOPOLOGY
      </div>
      <div style={{ position: "relative", width: "100%", height: compact ? 260 : 360 }}>
        <svg
          ref={svgRef}
          width="100%"
          height="100%"
          style={{ display: "block", overflow: "visible" }}
        >
          <defs>
            {/* Arrowhead marker for edges */}
            <marker
              id="arrowhead"
              markerWidth="10"
              markerHeight="7"
              refX="9"
              refY="3.5"
              orient="auto"
            >
              <path d="M0,0 L10,3.5 L0,7 Z" fill="#24303E" />
            </marker>
            {/* Active arrowhead */}
            <marker
              id="arrowhead-active"
              markerWidth="10"
              markerHeight="7"
              refX="9"
              refY="3.5"
              orient="auto"
            >
              <path d="M0,0 L10,3.5 L0,7 Z" fill="#E8A838" />
            </marker>
            {/* Active glow filter */}
            <filter id="active-glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feFlood flood-color="#E8A838" result="glow" />
              <feComposite in="glow" in2="blur" operator="in" />
              <feComposite in="SourceGraphic" in2="glow" operator="over" />
            </filter>
          </defs>

          {/* Edges - draw first so they're behind nodes */}
          {edges.map((edge) => {
            const fromPos = layout[edge.from];
            const toPos = layout[edge.to];
            if (!fromPos || !toPos) return null;

            const active = isEdgeActive(edge);
            const midX = (fromPos.x + toPos.x) / 2;
            const midY = (fromPos.y + toPos.y) / 2;

            // Calculate edge path avoiding node overlap
            const dx = toPos.x - fromPos.x;
            const dy = toPos.y - fromPos.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            const offset = NODE_RADIUS + 4;

            const startX = fromPos.x + (dx / distance) * offset;
            const startY = fromPos.y + (dy / distance) * offset;
            const endX = toPos.x - (dx / distance) * offset;
            const endY = toPos.y - (dy / distance) * offset;

            return (
              <g key={`${edge.from}-${edge.to}`}>
                <path
                  d={`M${startX},${startY} L${endX},${endY}`}
                  stroke={active ? "#E8A838" : "#24303E"}
                  strokeWidth={active ? 2.5 : 1.5}
                  fill="none"
                  markerEnd={`url(#${active ? "arrowhead-active" : "arrowhead"})`}
                  style={{
                    filter: active ? "url(#active-glow)" : "none",
                    transition: "stroke 200ms ease-out, filter 200ms ease-out",
                  }}
                />
                {edge.active && (
                  <circle
                    cx={midX}
                    cy={midY}
                    r={4}
                    fill="#E8A838"
                    style={{
                      animation: "pulse 1s ease-in-out infinite",
                    }}
                  />
                )}
              </g>
            );
          })}

          {/* Nodes */}
          {nodes.map((node) => {
            const pos = layout[node.id];
            if (!pos) return null;

            const style = NODE_TYPE_STYLES[node.type];
            const active = isNodeActive(node.id);
            const statusColor = STATUS_COLORS[node.status];

            return (
              <g
                key={node.id}
                onClick={() => onNodeClick?.(node)}
                style={{ cursor: onNodeClick ? "pointer" : "default" }}
              >
                {/* Node shape */}
                <path
                  d={(() => {
                    const { x, y } = pos;
                    const r = NODE_RADIUS;
                    switch (style.shape) {
                      case "circle":
                        return `M${x},${y - r} a${r},${r} 0 1,0 0,${2 * r} a${r},${r} 0 1,0 0,${-2 * r}`;
                      case "diamond":
                        return `M${x},${y - r} L${x + r},${y} L${x},${y + r} L${x - r},${y} Z`;
                      case "hexagon":
                        return [
                          ...Array(6).keys()
                        ].map((i) => {
                          const angle = (Math.PI / 3) * i - Math.PI / 6;
                          return `${x + r * Math.cos(angle)},${y + r * Math.sin(angle)}`;
                        }).join(" L") + " Z";
                    }
                  })()}
                  fill="none"
                  stroke={active ? "#E8A838" : style.color}
                  strokeWidth={active ? 2.5 : 1.5}
                  style={{
                    filter: active ? "url(#active-glow)" : "none",
                    transition: "stroke 200ms ease-out, filter 200ms ease-out",
                  }}
                />
                {/* Node fill */}
                <path
                  d={(() => {
                    const { x, y } = pos;
                    const r = NODE_RADIUS - 2;
                    switch (style.shape) {
                      case "circle":
                        return `M${x},${y - r} a${r},${r} 0 1,0 0,${2 * r} a${r},${r} 0 1,0 0,${-2 * r}`;
                      case "diamond":
                        return `M${x},${y - r} L${x + r},${y} L${x},${y + r} L${x - r},${y} Z`;
                      case "hexagon":
                        return [
                          ...Array(6).keys()
                        ].map((i) => {
                          const angle = (Math.PI / 3) * i - Math.PI / 6;
                          return `${x + r * Math.cos(angle)},${y + r * Math.sin(angle)}`;
                        }).join(" L") + " Z";
                    }
                  })()}
                  fill={active ? "rgba(232, 168, 56, 0.15)" : "rgba(16, 24, 31, 0.8)"}
                  stroke="none"
                />
                {/* Status indicator ring */}
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={NODE_RADIUS + 4}
                  fill="none"
                  stroke={statusColor}
                  strokeWidth={2}
                  strokeDasharray={node.status === "active" || node.status === "processing" ? "0" : "4,4"}
                  style={{
                    opacity: node.status === "idle" ? 0.4 : 1,
                    transition: "opacity 200ms ease-out",
                  }}
                />
                {/* Node type label */}
                <text
                  x={pos.x}
                  y={pos.y - NODE_RADIUS - 8}
                  textAnchor="middle"
                  fill="#6A7580"
                  fontFamily='"JetBrains Mono", monospace'
                  fontSize="9"
                  fontWeight="500"
                >
                  {style.label}
                </text>
                {/* Node name */}
                <text
                  x={pos.x}
                  y={pos.y + NODE_RADIUS + 16}
                  textAnchor="middle"
                  fill="#E4E8EC"
                  fontFamily='"IBM Plex Sans", sans-serif'
                  fontSize="12"
                  fontWeight="500"
                >
                  {node.name}
                </text>
                {/* Latency badge */}
                {node.latency_ms && (
                  <g>
                    <rect
                      x={pos.x - 30}
                      y={pos.y + NODE_RADIUS + 22}
                      width={60}
                      height={16}
                      rx={4}
                      fill="rgba(8, 12, 15, 0.9)"
                      stroke="#24303E"
                    />
                    <text
                      x={pos.x}
                      y={pos.y + NODE_RADIUS + 33}
                      textAnchor="middle"
                      fill={active ? "#E8A838" : "#6A7580"}
                      fontFamily='"JetBrains Mono", monospace'
                      fontSize="10"
                      fontWeight="500"
                    >
                      {node.latency_ms}ms
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        <style jsx>{`
          @keyframes pulse {
            0%, 100% { opacity: 1; transform: scale(1); }
            50% { opacity: 0.5; transform: scale(1.3); }
          }
        `}</style>
      </div>

      {/* Legend */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, marginTop: 16, paddingTop: 16, borderTop: "1px solid #24303E" }}>
        {["input", "processor", "router", "agent", "output"].map((type) => {
          const style = NODE_TYPE_STYLES[type as PipelineNode["type"]];
          return (
            <div key={type} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <div
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: style.shape === "circle" ? "50%" : style.shape === "diamond" ? "0" : "2px",
                  background: style.color,
                  transform: style.shape === "diamond" ? "rotate(45deg)" : "none",
                }}
              />
              <span className="text-mono-sm text-muted">{style.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}