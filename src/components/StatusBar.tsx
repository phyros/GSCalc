import React from 'react';
import { AngleMode, FxRateState } from '../types/calculator';
import { Wifi, WifiOff, RefreshCw } from 'lucide-react';

interface StatusBarProps {
  ans: string | undefined;
  fxState: FxRateState;
  angleMode: AngleMode;
  isRefreshing?: boolean;
  onRefreshFx: () => void;
  onAnsClick: () => void;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  ans,
  fxState,
  angleMode,
  isRefreshing,
  onRefreshFx,
  onAnsClick,
}) => {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

  const fxStatusColor =
    fxState.status === 'current'
      ? 'bg-emerald-400 text-emerald-400'
      : fxState.status === 'cached'
      ? 'bg-amber-400 text-amber-400'
      : 'bg-red-400 text-red-400';

  const fxTime = new Date(fxState.lastUpdated).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <footer className="h-7 border-t border-terminal bg-terminal-panel/90 flex items-center justify-between px-3 text-[11px] font-mono text-gray-400 select-none flex-shrink-0">
      {/* Left: Previous Answer & Angle Mode */}
      <div className="flex items-center gap-4">
        {/* ans display */}
        <div
          onClick={onAnsClick}
          className="flex items-center gap-1.5 cursor-pointer hover:text-white transition-colors group"
          title="Click to insert previous result (ans) into command input"
        >
          <span className="text-gray-400 font-semibold group-hover:text-terminal-accent">ans =</span>
          <span className="text-terminal-accent font-bold truncate max-w-[200px] glow-accent">
            {ans !== undefined ? ans : 'none'}
          </span>
        </div>

        {/* Angle mode */}
        <div className="flex items-center gap-1 text-gray-400 border-l border-terminal/60 pl-3">
          <span>ANGLE:</span>
          <span className="text-gray-200 font-bold uppercase">{angleMode}</span>
        </div>
      </div>

      {/* Middle: Keyboard Shortcuts Hint */}
      <div className="hidden md:flex items-center gap-3 text-gray-400 text-[10px]">
        <span><kbd className="px-1 py-0.2 bg-terminal-card border border-terminal rounded text-gray-300">Enter</kbd> calc</span>
        <span><kbd className="px-1 py-0.2 bg-terminal-card border border-terminal rounded text-gray-300">Tab</kbd> complete</span>
        <span><kbd className="px-1 py-0.2 bg-terminal-card border border-terminal rounded text-gray-300">↑/↓</kbd> history</span>
        <span><kbd className="px-1 py-0.2 bg-terminal-card border border-terminal rounded text-gray-300">Double-Click</kbd> insert result/formula</span>
      </div>

      {/* Right: FX Rates Status & Online Indicator */}
      <div className="flex items-center gap-3">
        {/* FX Rates Status */}
        <div
          onClick={isRefreshing ? undefined : onRefreshFx}
          className={`flex items-center gap-1.5 cursor-pointer transition-colors ${
            isRefreshing ? 'opacity-80 text-cyan-400' : 'hover:text-gray-200'
          }`}
          title={
            isRefreshing
              ? 'Fetching latest live exchange rates...'
              : `FX Rates: ${fxState.status.toUpperCase()} (Source: ${fxState.source}, Updated ${fxTime}). Click to refresh.`
          }
        >
          <span className={`w-2 h-2 rounded-full ${fxStatusColor.split(' ')[0]} ${isRefreshing ? 'animate-ping' : 'animate-pulse'}`} />
          <span className="text-[10px]">
            {isRefreshing ? 'FETCHING FX...' : `FX: ${fxState.status.toUpperCase()}`}
          </span>
          <RefreshCw className={`w-2.5 h-2.5 ${isRefreshing ? 'animate-spin text-cyan-400' : 'hover:rotate-180 transition-transform'}`} />
        </div>

        {/* Connectivity */}
        <div className="flex items-center gap-1 border-l border-terminal/60 pl-2">
          {isOnline ? (
            <span className="flex items-center gap-1 text-emerald-400 text-[10px]" title="Online">
              <Wifi className="w-3 h-3" />
            </span>
          ) : (
            <span className="flex items-center gap-1 text-amber-400 text-[10px]" title="Offline mode">
              <WifiOff className="w-3 h-3" />
              <span>Offline</span>
            </span>
          )}
        </div>
      </div>
    </footer>
  );
};
