import React, { useState } from 'react';
import { 
  Copy, 
  Check, 
  ArrowUpRight, 
  Edit3, 
  Star, 
  Trash2, 
  CornerDownRight, 
  Clock, 
  RefreshCw,
  AlertTriangle
} from 'lucide-react';
import { CalculationEntry } from '../types/calculator';
import { copyToClipboard } from '../utils/formatter';

interface HistoryItemProps {
  entry: CalculationEntry;
  onInsertInput: (text: string) => void;
  onEditRecalculate: (entry: CalculationEntry) => void;
  onToggleFavorite: (id: string) => void;
  onDelete: (id: string) => void;
}

export const HistoryItem: React.FC<HistoryItemProps> = ({
  entry,
  onInsertInput,
  onEditRecalculate,
  onToggleFavorite,
  onDelete,
}) => {
  const [copiedType, setCopiedType] = useState<'input' | 'result' | null>(null);

  const handleCopy = (text: string, type: 'input' | 'result', e: React.MouseEvent) => {
    e.stopPropagation();
    copyToClipboard(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 1500);
  };

  const handleResultDoubleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    onInsertInput(entry.result);
  };

  const formatCalcNumber = (num: number) => {
    return `[#${num.toString().padStart(3, '0')}]`;
  };

  const timeStr = new Date(entry.timestamp).toLocaleTimeString([], { 
    hour: '2-digit', 
    minute: '2-digit', 
    second: '2-digit' 
  });

  const isError = entry.type === 'error';

  return (
    <div className="group relative border-b border-terminal/60 hover:bg-terminal-card/60 transition-colors py-2.5 px-3 select-text font-mono text-xs">
      {/* Top Meta Row */}
      <div className="flex items-center justify-between text-[11px] text-gray-400 mb-1">
        <div className="flex items-center gap-2">
          <span className="text-terminal-accent font-semibold">{formatCalcNumber(entry.calcNumber)}</span>
          <span className="flex items-center gap-1 text-gray-400">
            <Clock className="w-3 h-3" />
            {timeStr}
          </span>
          {entry.recalculatedFromId && (
            <span className="flex items-center gap-1 text-amber-400 text-[10px] px-1 bg-amber-500/10 rounded">
              <RefreshCw className="w-2.5 h-2.5" />
              Recalculated
            </span>
          )}
          {entry.type === 'assignment' && (
            <span className="text-[10px] px-1 py-0.2 rounded bg-purple-500/10 text-purple-400 border border-purple-500/20">
              Variable
            </span>
          )}
          {entry.type === 'unit_conversion' && (
            <span className="text-[10px] px-1 py-0.2 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
              Unit
            </span>
          )}
          {entry.type === 'currency_conversion' && (
            <span className="text-[10px] px-1 py-0.2 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              FX
            </span>
          )}
        </div>

        {/* Hover Action Bar */}
        <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 bg-terminal-panel/90 px-1 py-0.5 rounded border border-terminal">
          <button
            onClick={(e) => handleCopy(entry.rawInput, 'input', e)}
            className="p-1 hover:text-white rounded hover:bg-terminal-card transition-colors"
            title="Copy Expression"
          >
            {copiedType === 'input' ? <Check className="w-3 h-3 text-terminal-accent" /> : <Copy className="w-3 h-3" />}
          </button>
          <button
            onClick={(e) => handleCopy(entry.result, 'result', e)}
            className="p-1 hover:text-white rounded hover:bg-terminal-card transition-colors"
            title="Copy Result"
          >
            {copiedType === 'result' ? <Check className="w-3 h-3 text-terminal-accent" /> : <ArrowUpRight className="w-3 h-3 text-cyan-400" />}
          </button>
          <button
            onClick={() => onInsertInput(entry.rawInput)}
            className="p-1 hover:text-white rounded hover:bg-terminal-card transition-colors text-gray-300"
            title="Insert Expression into Command Input"
          >
            <CornerDownRight className="w-3 h-3" />
          </button>
          <button
            onClick={() => onEditRecalculate(entry)}
            className="p-1 hover:text-white rounded hover:bg-terminal-card transition-colors text-amber-300"
            title="Edit & Recalculate"
          >
            <Edit3 className="w-3 h-3" />
          </button>
          <button
            onClick={() => onToggleFavorite(entry.id)}
            className={`p-1 rounded hover:bg-terminal-card transition-colors ${
              entry.isFavorite ? 'text-amber-400' : 'text-gray-400 hover:text-amber-300'
            }`}
            title={entry.isFavorite ? 'Unfavorite' : 'Save as Favorite'}
          >
            <Star className="w-3 h-3" fill={entry.isFavorite ? 'currentColor' : 'none'} />
          </button>
          <button
            onClick={() => onDelete(entry.id)}
            className="p-1 hover:text-red-400 rounded hover:bg-red-500/20 transition-colors text-gray-400"
            title="Delete from History"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Input Line */}
      <div className="flex items-baseline gap-2 mb-1">
        <span className="text-gray-400 select-none">&gt;</span>
        <span className="text-gray-200 font-medium">{entry.rawInput}</span>

        {/* Resolved Input if auto ans was prepended */}
        {entry.resolvedInput !== entry.rawInput && (
          <span className="text-[11px] text-gray-400 italic">
            (resolved: {entry.resolvedInput})
          </span>
        )}
      </div>

      {/* Result Line */}
      <div className="flex items-baseline gap-2 pl-4">
        {isError ? (
          <div className="flex items-center gap-1.5 text-red-400 bg-red-500/10 px-2 py-1 rounded border border-red-500/20 text-xs">
            <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
            <span>Error: {entry.error || entry.result}</span>
          </div>
        ) : (
          <div className="flex flex-col">
            <div 
              onDoubleClick={handleResultDoubleClick}
              title="Double-click to insert into prompt"
              className="flex items-baseline gap-2 cursor-pointer group/result inline-block"
            >
              <span className="text-terminal-accent font-bold select-none">=</span>
              <span className="text-terminal-accent font-bold text-sm glow-accent group-hover/result:underline">
                {entry.displayResult || entry.result}
              </span>
            </div>

            {/* Optional Conversion / Rate details */}
            {entry.conversionInfo && (
              <div className="text-[11px] text-cyan-400/90 mt-0.5 whitespace-pre-line font-mono leading-relaxed">
                ↳ {entry.conversionInfo}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
