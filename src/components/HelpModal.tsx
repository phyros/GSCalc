import React from 'react';
import { X, HelpCircle, Terminal, Calculator, Layers, ArrowRightLeft, BookOpen } from 'lucide-react';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertExample: (text: string) => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose, onInsertExample }) => {
  if (!isOpen) return null;

  const handleExampleClick = (text: string) => {
    onInsertExample(text);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50 font-mono text-xs select-none">
      <div className="bg-terminal-panel border border-terminal rounded-lg max-w-3xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="h-12 border-b border-terminal flex items-center justify-between px-4 bg-terminal-card/80">
          <div className="flex items-center gap-2 text-terminal-accent font-bold text-sm">
            <HelpCircle className="w-4 h-4" />
            <span>GSCalc Manual & Documentation</span>
          </div>
          <button onClick={onClose} className="p-1 hover:text-white rounded hover:bg-terminal-card text-gray-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 overflow-y-auto space-y-6 flex-1 select-text">
          {/* Section: Overview */}
          <div>
            <h3 className="text-terminal-accent font-bold text-sm mb-1 flex items-center gap-2">
              <Terminal className="w-4 h-4" />
              1. Keyboard-Driven Terminal Calculator
            </h3>
            <p className="text-gray-300 leading-relaxed">
              GSCalc is an offline-first Windows desktop terminal calculator. All mathematical calculations,
              variables, unit conversions, and currency conversions are entered into the command line at the bottom.
            </p>
          </div>

          {/* Section: Automatic Previous-Result Reuse */}
          <div className="border-t border-terminal pt-4">
            <h3 className="text-terminal-accent font-bold text-sm mb-2 flex items-center gap-2">
              <Calculator className="w-4 h-4" />
              2. Automatic Previous-Result Reuse (ans)
            </h3>
            <p className="text-gray-300 mb-2 leading-relaxed">
              Whenever you start an input with a binary arithmetic operator (<code className="text-terminal-accent">+</code>, <code className="text-terminal-accent">-</code>, <code className="text-terminal-accent">*</code>, <code className="text-terminal-accent">/</code>, <code className="text-terminal-accent">^</code>), GSCalc automatically prepends the previous result (<code className="text-terminal-accent">ans</code>).
            </p>
            <div className="bg-[#070a0e] border border-terminal rounded p-3 space-y-1 text-gray-300">
              <div className="cursor-pointer hover:text-terminal-accent" onClick={() => handleExampleClick('100 + 50')}>
                &gt; <span className="text-white">100 + 50</span> <span className="text-gray-500">= 150</span>
              </div>
              <div className="cursor-pointer hover:text-terminal-accent" onClick={() => handleExampleClick('* 2')}>
                &gt; <span className="text-cyan-400">* 2</span> <span className="text-gray-500">(resolved: ans * 2) = 300</span>
              </div>
              <div className="cursor-pointer hover:text-terminal-accent" onClick={() => handleExampleClick('/ 3')}>
                &gt; <span className="text-cyan-400">/ 3</span> <span className="text-gray-500">(resolved: ans / 3) = 100</span>
              </div>
              <div className="cursor-pointer hover:text-terminal-accent" onClick={() => handleExampleClick('+ 25')}>
                &gt; <span className="text-cyan-400">+ 25</span> <span className="text-gray-500">(resolved: ans + 25) = 125</span>
              </div>
            </div>
          </div>

          {/* Section: Math Operations & Functions */}
          <div className="border-t border-terminal pt-4">
            <h3 className="text-terminal-accent font-bold text-sm mb-2 flex items-center gap-2">
              <BookOpen className="w-4 h-4" />
              3. Supported Mathematical Operations & Functions
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="p-2 rounded bg-terminal-card border border-terminal">
                <div className="font-bold text-gray-200 mb-1">Arithmetic & Percentages</div>
                <div className="space-y-1 text-gray-400">
                  <div><code className="text-terminal-accent">5 + 3</code>, <code className="text-terminal-accent">10 - 4</code>, <code className="text-terminal-accent">12 * 8</code>, <code className="text-terminal-accent">100 / 4</code></div>
                  <div><code className="text-terminal-accent">2^8</code> (Exponentiation)</div>
                  <div><code className="text-terminal-accent">(10 + 5) * 2</code> (Parentheses)</div>
                  <div><code className="text-terminal-accent">10%</code> = 0.10</div>
                  <div><code className="text-terminal-accent">200 * 10%</code> = 20</div>
                  <div><code className="text-terminal-accent">200 + 10% of 200</code> = 220</div>
                  <div><code className="text-terminal-accent">1.5e-6</code> (Scientific notation)</div>
                </div>
              </div>

              <div className="p-2 rounded bg-terminal-card border border-terminal">
                <div className="font-bold text-gray-200 mb-1">Functions & Constants</div>
                <div className="space-y-1 text-gray-400">
                  <div><code className="text-terminal-accent">sqrt(144)</code>, <code className="text-terminal-accent">abs(-25)</code></div>
                  <div><code className="text-terminal-accent">round(12.567, 2)</code>, <code className="text-terminal-accent">floor()</code>, <code className="text-terminal-accent">ceil()</code></div>
                  <div><code className="text-terminal-accent">sin(30)</code>, <code className="text-terminal-accent">cos()</code>, <code className="text-terminal-accent">tan()</code></div>
                  <div><code className="text-terminal-accent">asin()</code>, <code className="text-terminal-accent">acos()</code>, <code className="text-terminal-accent">atan()</code></div>
                  <div><code className="text-terminal-accent">log(100)</code> (base-10), <code className="text-terminal-accent">ln(10)</code> (natural)</div>
                  <div><code className="text-terminal-accent">factorial(5)</code>, <code className="text-terminal-accent">exp(2)</code></div>
                  <div><code className="text-terminal-accent">min(10, 20)</code>, <code className="text-terminal-accent">max()</code>, <code className="text-terminal-accent">sum()</code>, <code className="text-terminal-accent">avg()</code></div>
                  <div>Constants: <code className="text-cyan-400">pi</code>, <code className="text-cyan-400">e</code></div>
                </div>
              </div>
            </div>
          </div>

          {/* Section: User-Defined Variables */}
          <div className="border-t border-terminal pt-4">
            <h3 className="text-terminal-accent font-bold text-sm mb-2 flex items-center gap-2">
              <Layers className="w-4 h-4" />
              4. User-Defined Variables
            </h3>
            <p className="text-gray-300 mb-2 leading-relaxed">
              Define persistent variables using <code className="text-purple-400">name = expression</code>.
              Variables are case-insensitive and persist across restarts.
            </p>
            <div className="bg-[#070a0e] border border-terminal rounded p-3 space-y-1 text-gray-300">
              <div className="cursor-pointer hover:text-terminal-accent" onClick={() => handleExampleClick('X = 25')}>
                &gt; <span className="text-purple-400">X = 25</span>
              </div>
              <div className="cursor-pointer hover:text-terminal-accent" onClick={() => handleExampleClick('price = 1250')}>
                &gt; <span className="text-purple-400">price = 1250</span>
              </div>
              <div className="cursor-pointer hover:text-terminal-accent" onClick={() => handleExampleClick('tax = 0.1')}>
                &gt; <span className="text-purple-400">tax = 0.1</span>
              </div>
              <div className="cursor-pointer hover:text-terminal-accent" onClick={() => handleExampleClick('price * (1 + tax)')}>
                &gt; <span className="text-white">price * (1 + tax)</span> <span className="text-gray-500">= 1375</span>
              </div>
            </div>
          </div>

          {/* Section: Unit & Currency Conversions */}
          <div className="border-t border-terminal pt-4">
            <h3 className="text-terminal-accent font-bold text-sm mb-2 flex items-center gap-2">
              <ArrowRightLeft className="w-4 h-4" />
              5. Unit & Currency Conversions
            </h3>
            <p className="text-gray-300 mb-2 leading-relaxed">
              Convert dimensional units (Length, Mass, Temperature, Time, Digital Storage, Speed, Area, Volume)
              and World Foreign Exchange rates using human-readable <code className="text-cyan-400">to</code> or <code className="text-cyan-400">in</code> expressions:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div
                onClick={() => handleExampleClick('100 km to mi')}
                className="p-2 rounded bg-terminal-card border border-terminal cursor-pointer hover:border-terminal-accent"
              >
                <div className="font-bold text-cyan-400">100 km to mi</div>
                <div className="text-gray-500 text-[11px]">= 62.137119 mi (Length)</div>
              </div>
              <div
                onClick={() => handleExampleClick('32 c to f')}
                className="p-2 rounded bg-terminal-card border border-terminal cursor-pointer hover:border-terminal-accent"
              >
                <div className="font-bold text-cyan-400">32 c to f</div>
                <div className="text-gray-500 text-[11px]">= 89.6 °F (Temperature)</div>
              </div>
              <div
                onClick={() => handleExampleClick('5 GB in MB')}
                className="p-2 rounded bg-terminal-card border border-terminal cursor-pointer hover:border-terminal-accent"
              >
                <div className="font-bold text-cyan-400">5 GB in MB</div>
                <div className="text-gray-500 text-[11px]">= 5000 MB (Digital Data)</div>
              </div>
              <div
                onClick={() => handleExampleClick('100 USD to EUR')}
                className="p-2 rounded bg-terminal-card border border-terminal cursor-pointer hover:border-terminal-accent"
              >
                <div className="font-bold text-emerald-400">100 USD to EUR</div>
                <div className="text-gray-500 text-[11px]">= 92.00 EUR (Foreign Exchange)</div>
              </div>
            </div>
          </div>

          {/* Section: Built-in Commands */}
          <div className="border-t border-terminal pt-4">
            <h3 className="text-terminal-accent font-bold text-sm mb-2">
              6. Terminal Commands
            </h3>
            <div className="space-y-1 text-xs text-gray-300">
              <div><code className="text-amber-400">help</code> — Open this manual</div>
              <div><code className="text-amber-400">unit-help</code> or <code className="text-amber-400">units</code> — Open dimensional units reference</div>
              <div><code className="text-amber-400">variables</code> or <code className="text-amber-400">vars</code> — Print all user variables</div>
              <div><code className="text-amber-400">show &lt;name&gt;</code> — Print details of a specific variable</div>
              <div><code className="text-amber-400">delete &lt;name&gt;</code> — Delete a specific variable</div>
              <div><code className="text-amber-400">clear-vars</code> — Delete all variables</div>
              <div><code className="text-amber-400">clear</code> — Clear screen history</div>
              <div><code className="text-amber-400">deg</code> / <code className="text-amber-400">rad</code> — Switch trigonometric angle mode</div>
              <div><code className="text-amber-400">rates</code> — View FX rate cache status</div>
              <div><code className="text-amber-400">refresh-rates</code> — Fetch updated exchange rates</div>
            </div>
          </div>

          {/* Section: Keyboard & Mouse Interactions */}
          <div className="border-t border-terminal pt-4">
            <h3 className="text-terminal-accent font-bold text-sm mb-2">
              7. Keyboard & Mouse Shortcuts
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs text-gray-300">
              <div><kbd className="px-1.5 py-0.5 bg-terminal-card border border-terminal rounded text-terminal-accent">Enter</kbd> — Calculate & execute</div>
              <div><kbd className="px-1.5 py-0.5 bg-terminal-card border border-terminal rounded text-terminal-accent">Tab</kbd> — Accept autocomplete suggestion</div>
              <div><kbd className="px-1.5 py-0.5 bg-terminal-card border border-terminal rounded text-terminal-accent">↑ / ↓</kbd> — Recall previous calculations</div>
              <div><kbd className="px-1.5 py-0.5 bg-terminal-card border border-terminal rounded text-terminal-accent">Double-Click</kbd> lane / result — Insert formula or result</div>
              <div><kbd className="px-1.5 py-0.5 bg-terminal-card border border-terminal rounded text-terminal-accent">Log Button</kbd> hover toolbar — View step-by-step trace &amp; units</div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-terminal bg-terminal-card/80 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-terminal-accent text-black font-bold rounded hover:opacity-90 transition-opacity"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
