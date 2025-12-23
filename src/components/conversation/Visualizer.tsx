"use client";

import React from "react";

interface VisualizerProps {
  inputVolume: number;
  outputVolume: number;
  isActive: boolean;
  status: "idle" | "connecting" | "connected" | "listening" | "speaking" | "reconnecting" | "error" | "closed";
}

export const Visualizer: React.FC<VisualizerProps> = ({
  inputVolume,
  outputVolume,
  isActive,
  status,
}) => {
  // Combine volumes for a single "activity" metric, biased towards output (AI speaking) for effect
  const activeVolume = Math.max(inputVolume * 0.8, outputVolume);

  const getStatusLabel = () => {
    switch (status) {
      case "speaking":
        return "AI 回复中";
      case "listening":
        return "聆听中";
      case "connected":
        return "已连接";
      case "connecting":
        return "连接中...";
      case "reconnecting":
        return "重连中...";
      case "error":
        return "连接错误";
      case "closed":
        return "已结束";
      default:
        return "准备中";
    }
  };

  return (
    <div className="relative w-64 h-64 flex items-center justify-center">
      {/* Outer Glow Ring */}
      <div
        className="absolute rounded-full border-2 border-blue-500/30 transition-all duration-75 ease-out"
        style={{
          width: `${100 + activeVolume * 150}%`,
          height: `${100 + activeVolume * 150}%`,
          opacity: Math.max(0, 0.5 - activeVolume * 0.3),
        }}
      />

      {/* Inner Pulse Ring */}
      <div
        className="absolute rounded-full bg-blue-500/20 blur-xl transition-all duration-75"
        style={{
          width: `${80 + activeVolume * 100}%`,
          height: `${80 + activeVolume * 100}%`,
        }}
      />

      {/* Speaking indicator ring */}
      {status === "speaking" && (
        <div
          className="absolute rounded-full border-2 border-purple-400/50 animate-ping"
          style={{
            width: "120%",
            height: "120%",
            animationDuration: "1.5s",
          }}
        />
      )}

      {/* Core Circle */}
      <div
        className={`
        relative z-10 w-32 h-32 rounded-full flex items-center justify-center shadow-[0_0_40px_rgba(59,130,246,0.5)]
        bg-gradient-to-br from-slate-900 to-slate-800 border border-slate-700
        transition-all duration-300
        ${isActive ? "scale-100" : "scale-90 opacity-50 grayscale"}
      `}
      >
        {isActive ? (
          <div className="flex gap-1 items-end h-8">
            {/* Simple Bar Visualizer inside the orb */}
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className={`w-1.5 rounded-full transition-all duration-75 ${
                  status === "speaking" ? "bg-purple-400" : "bg-blue-400"
                }`}
                style={{
                  height: `${20 + Math.random() * (activeVolume * 100)}%`,
                  opacity: 0.8,
                }}
              />
            ))}
          </div>
        ) : (
          <div className="text-slate-500 font-medium">准备中</div>
        )}
      </div>

      {/* Status Label */}
      <div className="absolute -bottom-12 text-center w-full">
        <span
          className={`text-sm font-medium tracking-wide ${
            isActive
              ? status === "speaking"
                ? "text-purple-400 animate-pulse"
                : "text-blue-400 animate-pulse"
              : "text-slate-500"
          }`}
        >
          {getStatusLabel()}
        </span>
      </div>
    </div>
  );
};
