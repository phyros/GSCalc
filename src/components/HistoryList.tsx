import React, { useEffect, useRef } from 'react';
import { HistoryItem } from './HistoryItem';
import { CalculationEntry } from '../types/calculator';
import { Terminal, Star, Trash2 } from 'lucide-react';

interface HistoryListProps {
  entries: CalculationEntry[];
  searchQuery: string;
  onInsertInput: (text: string, replace?: boolean) => void;
  onEditRecalculate: (entry: CalculationEntry) => void;
  onToggleFavorite: (id: string) => void;
  onDelete: (id: string) => void;
  onClearHistory: () => void;
  filterFavoritesOnly: boolean;
  onToggleFavoritesFilter: () => void;
}

export const HistoryList: React.FC<HistoryListProps> = ({
  entries,
  searchQuery,
  onInsertInput,
  onEditRecalculate,
  onToggleFavorite,
  onDelete,
  onClearHistory,
  filterFavoritesOnly,
  onToggleFavoritesFilter,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const prevCountRef = useRef(entries.length);

  // Auto-scroll to bottom on new entries
  useEffect(() => {
    if (entries.length > prevCountRef.current && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
    prevCountRef.current = entries.length;
  }, [entries.length]);

  // Filter entries
  const filtered = entries.filter((e) => {
    if (filterFavoritesOnly && !e.isFavorite) return false;
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      e.rawInput.toLowerCase().includes(q) ||
      e.resolvedInput.toLowerCase().includes(q) ||
      e.result.toLowerCase().includes(q) ||
      (e.conversionInfo && e.conversionInfo.toLowerCase().includes(q))
    );
  });

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-terminal-bg select-text relative">
      {/* Mini filter toolbar if search or favorites active */}
      <div className="h-7 border-b border-terminal/40 bg-terminal-panel/50 flex items-center justify-between px-3 text-[11px] text-gray-400 select-none">
        <div className="flex items-center gap-3">
          <span className="font-mono text-gray-400">
            {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}
            {searchQuery && ` (matching "${searchQuery}")`}
          </span>

          <button
            onClick={onToggleFavoritesFilter}
            className={`flex items-center gap-1 px-1.5 py-0.5 rounded transition-colors ${
              filterFavoritesOnly
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'hover:text-gray-200'
            }`}
            title="Filter favorite calculations"
          >
            <Star className="w-3 h-3" fill={filterFavoritesOnly ? 'currentColor' : 'none'} />
            <span>Favorites</span>
          </button>
        </div>

        {entries.length > 0 && (
          <button
            onClick={onClearHistory}
            className="flex items-center gap-1 hover:text-red-400 text-gray-400 transition-colors"
            title="Clear all calculation history"
          >
            <Trash2 className="w-3 h-3" />
            <span>Clear screen</span>
          </button>
        )}
      </div>

      {/* Scrollable list */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto overflow-x-hidden p-1 space-y-0.5">
        {filtered.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-8 select-none font-mono">
            <Terminal className="w-12 h-12 text-terminal-border mb-3" />
            <div className="text-gray-400 text-sm font-semibold mb-1">
              {searchQuery
                ? 'No calculations match your search'
                : filterFavoritesOnly
                ? 'No starred favorite calculations'
                : 'Ready for calculations'}
            </div>
            <div className="text-gray-400 text-xs max-w-sm leading-relaxed">
              {searchQuery ? (
                'Try searching for a different number, variable, or unit conversion.'
              ) : (
                <>
                  Type mathematical expressions like <code className="text-terminal-accent">100 + 50</code>, 
                  unit conversions like <code className="text-cyan-400">100 km to mi</code>, 
                  or type <code className="text-purple-400">help</code> for the full guide.
                </>
              )}
            </div>
          </div>
        ) : (
          filtered.map((entry) => (
            <HistoryItem
              key={entry.id}
              entry={entry}
              onInsertInput={onInsertInput}
              onEditRecalculate={onEditRecalculate}
              onToggleFavorite={onToggleFavorite}
              onDelete={onDelete}
            />
          ))
        )}
      </div>
    </div>
  );
};
