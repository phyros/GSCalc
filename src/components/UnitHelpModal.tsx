import React, { useState } from 'react';
import { unitRegistry } from '../engine/units';
import { currencyEngine } from '../engine/currency';
import { X, Search, BookOpen, CornerDownRight } from 'lucide-react';

interface UnitHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsert: (text: string) => void;
}

export const UnitHelpModal: React.FC<UnitHelpModalProps> = ({ isOpen, onClose, onInsert }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'units' | 'currencies'>('units');

  if (!isOpen) return null;

  const categories = unitRegistry.getAllCategories();
  const currencies = currencyEngine.getSupportedCurrencies();

  const filteredCategories = categories.map((cat) => {
    const q = searchTerm.toLowerCase();
    const matchingUnits = cat.units.filter(
      (u) =>
        u.symbol.toLowerCase().includes(q) ||
        u.name.toLowerCase().includes(q) ||
        u.aliases.some((a) => a.toLowerCase().includes(q))
    );
    return { ...cat, units: matchingUnits };
  }).filter((cat) => cat.units.length > 0);

  const filteredCurrencies = currencies.filter(
    (c) =>
      c.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.symbol.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50 font-mono text-xs select-none">
      <div className="bg-terminal-panel border border-terminal rounded-lg max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="h-12 border-b border-terminal flex items-center justify-between px-4 bg-terminal-card/80">
          <div className="flex items-center gap-2 text-terminal-accent font-bold text-sm">
            <BookOpen className="w-4 h-4" />
            <span>Unit & Currency Reference Guide</span>
          </div>
          <button onClick={onClose} className="p-1 hover:text-white rounded hover:bg-terminal-card text-gray-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Tabs */}
        <div className="p-3 border-b border-terminal bg-terminal-panel flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search units or currencies (e.g. km, pound, celsius, EUR)..."
              className="w-full bg-[#070a0e] border border-terminal rounded pl-8 pr-3 py-1.5 text-gray-200 placeholder-gray-500 focus:outline-none focus:border-terminal-accent"
              autoFocus
            />
          </div>

          <div className="flex rounded border border-terminal p-0.5 bg-terminal-card">
            <button
              onClick={() => setActiveTab('units')}
              className={`px-3 py-1 rounded transition-colors ${
                activeTab === 'units' ? 'bg-terminal-panel text-terminal-accent font-bold' : 'text-gray-400 hover:text-white'
              }`}
            >
              Units
            </button>
            <button
              onClick={() => setActiveTab('currencies')}
              className={`px-3 py-1 rounded transition-colors ${
                activeTab === 'currencies' ? 'bg-terminal-panel text-cyan-400 font-bold' : 'text-gray-400 hover:text-white'
              }`}
            >
              Currencies
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {activeTab === 'units' ? (
            filteredCategories.length === 0 ? (
              <div className="text-center py-10 text-gray-400">No units match your search.</div>
            ) : (
              filteredCategories.map((cat) => (
                <div key={cat.name} className="border border-terminal rounded-md p-3 bg-terminal-card/40">
                  <div className="flex items-baseline justify-between mb-2">
                    <span className="font-bold text-terminal-accent text-sm">{cat.name}</span>
                    <span className="text-[11px] text-gray-400">{cat.description}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {cat.units.map((u) => (
                      <div
                        key={u.symbol}
                        onClick={() => {
                          onInsert(` ${u.symbol} `);
                          onClose();
                        }}
                        className="p-2 rounded bg-terminal-panel border border-terminal hover:border-terminal-accent cursor-pointer group flex items-center justify-between"
                        title="Click to insert unit into command line"
                      >
                        <div>
                          <div className="font-bold text-gray-200 group-hover:text-terminal-accent">{u.symbol}</div>
                          <div className="text-[10px] text-gray-400 truncate max-w-[120px]">{u.name}</div>
                        </div>
                        <CornerDownRight className="w-3 h-3 text-gray-400 group-hover:text-terminal-accent" />
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {filteredCurrencies.map((c) => (
                <div
                  key={c.code}
                  onClick={() => {
                    onInsert(` ${c.code} `);
                    onClose();
                  }}
                  className="p-2.5 rounded bg-terminal-card border border-terminal hover:border-cyan-400 cursor-pointer group flex items-center justify-between"
                  title="Click to insert currency into command line"
                >
                  <div>
                    <div className="flex items-center gap-1.5 font-bold text-cyan-400">
                      <span>{c.code}</span>
                      <span className="text-gray-400 font-normal">({c.symbol})</span>
                    </div>
                    <div className="text-[10px] text-gray-400">{c.name}</div>
                  </div>
                  <CornerDownRight className="w-3 h-3 text-gray-400 group-hover:text-cyan-400" />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Example Hint */}
        <div className="p-3 border-t border-terminal bg-terminal-card/60 flex items-center justify-between text-gray-400 text-[11px]">
          <div>
            Syntax: <code className="text-terminal-accent">100 km to mi</code>,{' '}
            <code className="text-cyan-400">100 USD to EUR</code>, or{' '}
            <code className="text-purple-400">32 c to f</code>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-1 bg-terminal-panel border border-terminal rounded text-gray-300 hover:text-white"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
