import React, { useState, useMemo } from 'react';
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
  AlertTriangle,
  FileText,
  X
} from 'lucide-react';
import { CalculationEntry } from '../types/calculator';
import { copyToClipboard } from '../utils/formatter';
import { getFormulaFromEntry } from '../utils/formula';
import { explainEntry } from '../utils/explainer';

interface HistoryItemProps {
  entry: CalculationEntry;
  onInsertInput: (text: string, replace?: boolean) => void;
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
  const [showLog, setShowLog] = useState(false);
  const [copiedLog, setCopiedLog] = useState(false);

  const formulaExpr = getFormulaFromEntry(entry);

  const logSteps = useMemo(() => {
    return explainEntry(entry);
  }, [entry]);

  const formattedLogText = useMemo(() => {
    return logSteps.map((s) => `[${s.title}]\n${s.lines.join('\n')}`).join('\n\n');
  }, [logSteps]);

  const handleCopy = (text: string, type: 'input' | 'result', e: React.MouseEvent) => {
    e.stopPropagation();
    copyToClipboard(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 1500);
  };

  const handleInsert = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (formulaExpr) {
      onInsertInput(formulaExpr, true);
    } else {
      onInsertInput(entry.result);
    }
  };

  const handleLaneDoubleClick = (e: React.MouseEvent) => {
    // If click was inside a button or action bar, do nothing
    if ((e.target as HTMLElement).closest('button')) {
      return;
    }
    handleInsert(e);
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
    <div 
      onDoubleClick={handleLaneDoubleClick}
      className="group relative border-b border-terminal/60 hover:bg-terminal-card/60 transition-colors py-2.5 px-3 select-text font-mono text-xs cursor-default"
    >
      {/* Top Meta Row */}
      <div className="flex items-center justify-between text-[11px] text-gray-400 mb-1">
        <div className="flex items-center gap-2">
          <span className="text-terminal-accent font-semibold">{formatCalcNumber(entry.calcNumber)}</span>
          <span className="flex items-center gap-1 text-gray-400">
            <Clock className="w-3 h-3" />
            {timeStr}
          </span>
          {formulaExpr && (
            <span className="text-[10px] px-1 py-0.2 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 font-semibold">
              Formula
            </span>
          )}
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
            onClick={(e) => handleCopy(formulaExpr || entry.result, 'result', e)}
            className="p-1 hover:text-white rounded hover:bg-terminal-card transition-colors"
            title={formulaExpr ? `Copy Formula (${formulaExpr})` : "Copy Result"}
          >
            {copiedType === 'result' ? <Check className="w-3 h-3 text-terminal-accent" /> : <ArrowUpRight className="w-3 h-3 text-cyan-400" />}
          </button>
          <button
            onClick={() => onInsertInput(formulaExpr || entry.rawInput, !!formulaExpr)}
            className={`p-1 hover:text-white rounded hover:bg-terminal-card transition-colors ${
              formulaExpr ? 'text-cyan-400' : 'text-gray-300'
            }`}
            title={formulaExpr ? `Insert Formula [${formulaExpr}] into Command Input` : "Insert Expression into Command Input"}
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
            onClick={(e) => {
              e.stopPropagation();
              setShowLog((prev) => !prev);
            }}
            className={`p-1 rounded transition-colors ${
              showLog 
                ? 'text-cyan-300 bg-cyan-500/20 border border-cyan-500/40 shadow-sm' 
                : 'hover:text-cyan-300 hover:bg-terminal-card text-gray-400'
            }`}
            title={showLog ? "Hide Calculation Log" : "View Calculation Log & Steps"}
          >
            <FileText className="w-3 h-3" />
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
      <div 
        onDoubleClick={handleInsert}
        className="flex items-baseline gap-2 mb-1 cursor-pointer"
        title={formulaExpr ? `Double-click to paste formula "${formulaExpr}" into prompt` : undefined}
      >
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
          <div 
            onDoubleClick={handleInsert}
            className="flex items-center gap-1.5 text-red-400 bg-red-500/10 px-2 py-1 rounded border border-red-500/20 text-xs cursor-pointer"
            title={formulaExpr ? `Double-click to paste formula "${formulaExpr}" into prompt` : undefined}
          >
            <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
            <span>Error: {entry.error || entry.result}</span>
          </div>
        ) : (
          <div className="flex flex-col">
            <div 
              onDoubleClick={handleInsert}
              title={
                formulaExpr 
                  ? `Double-click to paste formula "${formulaExpr}" into prompt` 
                  : "Double-click to insert into prompt"
              }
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

      {/* Expandable Calculation Log & Dimensional Trace */}
      {showLog && (
        <div 
          onClick={(e) => e.stopPropagation()}
          className="mt-2.5 ml-4 p-3 bg-[#05080f] border border-cyan-500/40 rounded-md font-mono text-[11px] shadow-lg animate-in fade-in duration-150 select-text"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-cyan-500/20 pb-1.5 mb-2 text-cyan-400">
            <div className="flex items-center gap-1.5 font-bold tracking-wider text-xs">
              <FileText className="w-3.5 h-3.5 text-cyan-400" />
              <span>CALCULATION LOG &amp; TRACE</span>
              <span className="text-[10px] text-gray-500 font-normal">
                {formatCalcNumber(entry.calcNumber)}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  copyToClipboard(formattedLogText);
                  setCopiedLog(true);
                  setTimeout(() => setCopiedLog(false), 1500);
                }}
                className="px-2 py-0.5 rounded bg-terminal-card hover:bg-terminal border border-terminal/80 text-[10px] text-gray-300 hover:text-white flex items-center gap-1 transition-colors"
                title="Copy Calculation Log to Clipboard"
              >
                {copiedLog ? <Check className="w-2.5 h-2.5 text-terminal-accent" /> : <Copy className="w-2.5 h-2.5" />}
                <span>{copiedLog ? 'Copied' : 'Copy Log'}</span>
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowLog(false);
                }}
                className="p-1 hover:text-white rounded hover:bg-terminal-card text-gray-400 transition-colors"
                title="Close Log"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Log Steps */}
          <div className="space-y-2 leading-relaxed">
            {logSteps.map((step, idx) => (
              <div key={idx} className="bg-terminal-panel/40 p-2 rounded border border-terminal/30">
                <div className={`font-semibold text-[10.5px] uppercase tracking-wider mb-1 flex items-center gap-1.5 ${
                  step.type === 'error' ? 'text-red-400' :
                  step.type === 'tip' ? 'text-amber-300' :
                  step.type === 'units' ? 'text-blue-400' :
                  step.type === 'dimensions' ? 'text-purple-400' :
                  step.type === 'result' ? 'text-terminal-accent font-bold' :
                  'text-cyan-300'
                }`}>
                  <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
                  <span>{step.title}</span>
                </div>
                <div className="space-y-0.5 pl-3 border-l border-terminal/40">
                  {step.lines.map((line, lIdx) => (
                    <div 
                      key={lIdx} 
                      className={`${
                        step.type === 'tip' ? 'text-amber-200/90' :
                        step.type === 'result' ? 'text-gray-100 font-semibold' :
                        'text-gray-300'
                      }`}
                    >
                      {line}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
