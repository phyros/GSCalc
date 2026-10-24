import React from 'react';
import { 
  Terminal, 
  Search, 
  X, 
  Sliders, 
  BookOpen, 
  Layers, 
  HelpCircle, 
  Pin
} from 'lucide-react';
import { AngleMode } from '../types/calculator';
import pkg from '../../package.json';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  angleMode: AngleMode;
  onAngleModeToggle: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onOpenUnitHelp: () => void;
  onToggleVariables: () => void;
  isVariablesOpen: boolean;
  variablesCount: number;
  isPinned: boolean;
  onTogglePin: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  searchQuery,
  onSearchChange,
  angleMode,
  onAngleModeToggle,
  onOpenSettings,
  onOpenHelp,
  onOpenUnitHelp,
  onToggleVariables,
  isVariablesOpen,
  variablesCount,
  isPinned,
  onTogglePin,
}) => {
  return (
    <header className="h-12 border-b border-terminal bg-terminal-panel flex items-center justify-between px-3 select-none flex-shrink-0 text-xs">
      {/* Left: Branding & Terminal Badge */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 font-mono font-bold tracking-wider text-terminal-accent glow-accent">
          <Terminal className="w-4 h-4" />
          <span className="text-sm">GSCalc</span>
          <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-terminal-card border border-terminal text-muted-foreground font-normal">
            v{pkg.version}
          </span>
        </div>

        {/* Angle mode toggle */}
        <button
          onClick={onAngleModeToggle}
          title={`Click to switch angle mode (currently ${angleMode.toUpperCase()})`}
          className="flex items-center gap-1 px-2 py-1 rounded bg-terminal-card border border-terminal hover:border-terminal-accent text-terminal-accent font-mono transition-colors"
        >
          <span className="text-[10px] text-gray-400">MODE:</span>
          <span className="font-bold">{angleMode.toUpperCase()}</span>
        </button>
      </div>

      {/* Middle: Search Bar */}
      <div className="flex-1 max-w-md mx-4">
        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 absolute left-2.5 text-gray-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search history (expression or result)... [Ctrl+F]"
            className="w-full bg-[#070a0e] border border-terminal rounded pl-8 pr-7 py-1 text-xs font-mono text-gray-200 placeholder-gray-500 focus:outline-none focus:border-terminal-accent transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-2 text-gray-400 hover:text-gray-200"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Right: Actions and Controls */}
      <div className="flex items-center gap-1.5">
        {/* Variables Drawer Button */}
        <button
          onClick={onToggleVariables}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-mono transition-colors ${
            isVariablesOpen
              ? 'bg-terminal-card border-terminal-accent text-terminal-accent'
              : 'bg-transparent border-terminal text-gray-300 hover:bg-terminal-card hover:text-white'
          }`}
          title="Toggle User Variables Panel"
        >
          <Layers className="w-3.5 h-3.5" />
          <span>vars</span>
          {variablesCount > 0 && (
            <span className="px-1 py-0.2 bg-terminal-border rounded text-[10px] font-bold">
              {variablesCount}
            </span>
          )}
        </button>

        {/* Units Guide Button */}
        <button
          onClick={onOpenUnitHelp}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded border border-terminal text-gray-300 hover:bg-terminal-card hover:text-white text-xs font-mono transition-colors"
          title="Dimensional Unit Reference Guide"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>units</span>
        </button>

        {/* Settings Button */}
        <button
          onClick={onOpenSettings}
          className="p-1.5 rounded border border-terminal text-gray-300 hover:bg-terminal-card hover:text-white transition-colors"
          title="Settings & Themes"
        >
          <Sliders className="w-3.5 h-3.5" />
        </button>

        {/* Help Button */}
        <button
          onClick={onOpenHelp}
          className="p-1.5 rounded border border-terminal text-gray-300 hover:bg-terminal-card hover:text-white transition-colors"
          title="Help & Documentation"
        >
          <HelpCircle className="w-3.5 h-3.5" />
        </button>

        {/* Window Pin */}
        <button
          onClick={onTogglePin}
          className={`p-1.5 rounded border transition-colors ${
            isPinned
              ? 'border-terminal-accent text-terminal-accent bg-terminal-card'
              : 'border-terminal text-gray-400 hover:text-gray-200'
          }`}
          title={isPinned ? 'Always on Top: ON' : 'Always on Top: OFF'}
        >
          <Pin className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
