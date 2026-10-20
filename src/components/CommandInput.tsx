import React, { useState, useEffect, useRef } from 'react';
import { CornerDownLeft, XCircle } from 'lucide-react';
import { unitRegistry } from '../engine/units';
import { currencyEngine } from '../engine/currency';
import { VariableItem, UserConstant, FormulaDefinition, InteractivePromptState } from '../types/calculator';
import Decimal from 'decimal.js';
import { calcEngine, EvalContext } from '../engine/calculator';
import { areDimensionsEqual, isDimensionless, dimensionToKey, KNOWN_DIMENSIONS } from '../engine/dimensions';

interface CommandInputProps {
  input: string;
  onChange: (val: string) => void;
  onSubmit: (val: string) => void;
  onCancelPrompt?: () => void;
  history: string[];
  variables: Map<string, VariableItem>;
  constants: Map<string, UserConstant>;
  formulas: FormulaDefinition[];
  autoAnsAvailable: boolean;
  interactivePrompt: InteractivePromptState | null;
}

interface Suggestion {
  label: string;
  insertText: string;
  category: 'command' | 'function' | 'variable' | 'constant' | 'formula' | 'unit' | 'currency' | 'special';
  description?: string;
}

const BUILTIN_COMMANDS: Suggestion[] = [
  { label: 'help', insertText: 'help', category: 'command', description: 'Show interactive documentation' },
  { label: 'unit-help', insertText: 'unit-help', category: 'command', description: 'Show dimensional unit conversions' },
  { label: 'variables', insertText: 'variables', category: 'command', description: 'List all temporary variables' },
  { label: 'clear-vars', insertText: 'clear-vars', category: 'command', description: 'Purge all temporary variables' },
  { label: 'constants', insertText: 'constants', category: 'command', description: 'List permanent user constants' },
  { label: 'formulas', insertText: 'formulas', category: 'command', description: 'List saved formulas' },
  { label: 'formula-new', insertText: 'formula-new ', category: 'command', description: 'Register new formula: formula-new D=(H*2)+CL' },
  { label: 'clear', insertText: 'clear', category: 'command', description: 'Clear screen calculation history' },
  { label: 'deg', insertText: 'deg', category: 'command', description: 'Set trigonometric mode to Degrees' },
  { label: 'rad', insertText: 'rad', category: 'command', description: 'Set trigonometric mode to Radians' },
  { label: 'rates', insertText: 'rates', category: 'command', description: 'Show current FX exchange rates' },
  { label: 'refresh-rates', insertText: 'refresh-rates', category: 'command', description: 'Refresh FX rates from server' },
];

const BUILTIN_FUNCTIONS: Suggestion[] = [
  { label: 'sqrt(x)', insertText: 'sqrt(', category: 'function', description: 'Square root' },
  { label: 'abs(x)', insertText: 'abs(', category: 'function', description: 'Absolute value' },
  { label: 'round(x, n)', insertText: 'round(', category: 'function', description: 'Round to n decimals' },
  { label: 'floor(x)', insertText: 'floor(', category: 'function', description: 'Floor function' },
  { label: 'ceil(x)', insertText: 'ceil(', category: 'function', description: 'Ceiling function' },
  { label: 'sin(x)', insertText: 'sin(', category: 'function', description: 'Sine' },
  { label: 'cos(x)', insertText: 'cos(', category: 'function', description: 'Cosine' },
  { label: 'tan(x)', insertText: 'tan(', category: 'function', description: 'Tangent' },
  { label: 'asin(x)', insertText: 'asin(', category: 'function', description: 'Arc sine' },
  { label: 'acos(x)', insertText: 'acos(', category: 'function', description: 'Arc cosine' },
  { label: 'atan(x)', insertText: 'atan(', category: 'function', description: 'Arc tangent' },
  { label: 'log(x)', insertText: 'log(', category: 'function', description: 'Base-10 logarithm' },
  { label: 'ln(x)', insertText: 'ln(', category: 'function', description: 'Natural logarithm' },
  { label: 'exp(x)', insertText: 'exp(', category: 'function', description: 'Exponential e^x' },
  { label: 'factorial(x)', insertText: 'factorial(', category: 'function', description: 'Factorial n!' },
  { label: 'min(a, b)', insertText: 'min(', category: 'function', description: 'Minimum of values' },
  { label: 'max(a, b)', insertText: 'max(', category: 'function', description: 'Maximum of values' },
  { label: 'sum(a, b...)', insertText: 'sum(', category: 'function', description: 'Sum of values' },
  { label: 'avg(a, b...)', insertText: 'avg(', category: 'function', description: 'Average of values' },
];

export const CommandInput: React.FC<CommandInputProps> = ({
  input,
  onChange,
  onSubmit,
  onCancelPrompt,
  history,
  variables,
  constants,
  formulas,
  autoAnsAvailable,
  interactivePrompt,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [draftInput, setDraftInput] = useState<string>('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [selectedSugIndex, setSelectedSugIndex] = useState<number>(0);
  const [showSuggestions, setShowSuggestions] = useState<boolean>(false);
  const [hasNavigatedSug, setHasNavigatedSug] = useState<boolean>(false);

  // Focus input automatically on mount, window focus, or whenever interactivePrompt changes
  useEffect(() => {
    inputRef.current?.focus();
    const handleWindowFocus = () => inputRef.current?.focus();
    window.addEventListener('focus', handleWindowFocus);
    return () => window.removeEventListener('focus', handleWindowFocus);
  }, [interactivePrompt]);

  // Auto-scroll selected suggestion into view
  useEffect(() => {
    if (showSuggestions) {
      const activeEl = document.getElementById(`sug-item-${selectedSugIndex}`);
      activeEl?.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedSugIndex, showSuggestions]);

  // Compute suggestions based on current word
  useEffect(() => {
    // If in interactive prompt mode
    if (interactivePrompt) {
      if (interactivePrompt.type === 'formula_run') {
        const matches: Suggestion[] = [];
        if ('calc'.startsWith(input.toLowerCase())) {
          matches.push({
            label: 'calc',
            insertText: 'calc',
            category: 'special',
            description: 'Solve/calculate this variable',
          });
        }
        if ('cancel'.startsWith(input.toLowerCase())) {
          matches.push({
            label: 'cancel',
            insertText: 'cancel',
            category: 'special',
            description: 'Cancel formula execution',
          });
        }
        setSuggestions(matches);
        setShowSuggestions(matches.length > 0);
        setSelectedSugIndex(0);
        return;
      } else {
        setSuggestions([]);
        setShowSuggestions(false);
        return;
      }
    }

    const trimmed = input.trim();
    if (!trimmed) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    const lowerInput = input.toLowerCase();

    // --- CONTEXT 1: 'formula ' command -> Filter ONLY formulas ---
    if (lowerInput.startsWith('formula ')) {
      const q = input.slice(8).trim().toLowerCase();
      const matches: Suggestion[] = [];
      for (const f of formulas) {
        if (!q || f.name.toLowerCase().includes(q) || f.rawFormula.toLowerCase().includes(q)) {
          matches.push({
            label: f.name,
            insertText: `formula ${f.name}`,
            category: 'formula',
            description: f.rawFormula,
          });
        }
      }
      setSuggestions(matches.slice(0, 8));
      setSelectedSugIndex(0);
      setShowSuggestions(matches.length > 0);
      return;
    }

    // --- CONTEXT 2: 'delete-formula ' / 'del-formula ' command ---
    if (lowerInput.startsWith('delete-formula ') || lowerInput.startsWith('del-formula ')) {
      const prefix = lowerInput.startsWith('delete-formula ') ? 'delete-formula ' : 'del-formula ';
      const q = input.slice(prefix.length).trim().toLowerCase();
      const matches: Suggestion[] = [];
      for (const f of formulas) {
        if (!q || f.name.toLowerCase().includes(q)) {
          matches.push({
            label: f.name,
            insertText: `${prefix}${f.name}`,
            category: 'formula',
            description: f.rawFormula,
          });
        }
      }
      setSuggestions(matches.slice(0, 8));
      setSelectedSugIndex(0);
      setShowSuggestions(matches.length > 0);
      return;
    }

    // --- CONTEXT 3: 'show ' command -> Filter variables and constants ---
    if (lowerInput.startsWith('show ')) {
      const q = input.slice(5).trim().toLowerCase();
      const matches: Suggestion[] = [];
      for (const [name, item] of constants.entries()) {
        if (!q || name.includes(q)) {
          matches.push({
            label: item.name,
            insertText: `show ${item.name}`,
            category: 'constant',
            description: `const = ${item.value}`,
          });
        }
      }
      for (const [name, item] of variables.entries()) {
        if (!q || name.includes(q)) {
          matches.push({
            label: item.name,
            insertText: `show ${item.name}`,
            category: 'variable',
            description: `= ${item.value}`,
          });
        }
      }
      setSuggestions(matches.slice(0, 8));
      setSelectedSugIndex(0);
      setShowSuggestions(matches.length > 0);
      return;
    }

    // --- CONTEXT 4: 'delete ' / 'del ' command -> Filter variables ---
    if (lowerInput.startsWith('delete ') || lowerInput.startsWith('del ')) {
      const prefix = lowerInput.startsWith('delete ') ? 'delete ' : 'del ';
      const q = input.slice(prefix.length).trim().toLowerCase();
      const matches: Suggestion[] = [];
      for (const [name, item] of variables.entries()) {
        if (!q || name.includes(q)) {
          matches.push({
            label: item.name,
            insertText: `${prefix}${item.name}`,
            category: 'variable',
            description: `= ${item.value}`,
          });
        }
      }
      setSuggestions(matches.slice(0, 8));
      setSelectedSugIndex(0);
      setShowSuggestions(matches.length > 0);
      return;
    }

    // --- CONTEXT 5: Unit & Currency Conversion: '<sourceExpr> (to|in|as) <prefix>' ---
    const convMatch = input.match(/^(.*?)\s+(to|in|as)\s+([a-zA-Z0-9µΩ°/]*)$/i);
    if (convMatch) {
      const sourceExpr = convMatch[1].trim();
      const q = convMatch[3].trim().toLowerCase();

      // Build evaluation context
      const evalCtx: EvalContext = {
        variables: new Map(
          Array.from(variables.entries()).map(([k, v]) => [
            k,
            { value: new Decimal(v.value), unit: v.unit },
          ])
        ),
        constants: new Map(
          Array.from(constants.entries()).map(([k, v]) => [
            k,
            { value: new Decimal(v.value), unit: v.unit },
          ])
        ),
        angleMode: 'rad',
      };

      try {
        const tokens = calcEngine.tokenize(sourceExpr);
        const parseRes = calcEngine.parse(tokens);
        const evalRes = calcEngine.evaluate(parseRes.ast, evalCtx);

        const matches: Suggestion[] = [];
        const seen = new Set<string>();

        // 1. Currency Conversion
        if (evalRes.unit && currencyEngine.isCurrency(evalRes.unit)) {
          const sourceCur = evalRes.unit.toUpperCase();
          const currencies = currencyEngine.getSupportedCurrencies();
          for (const c of currencies) {
            if (c.code !== sourceCur && (!q || c.code.toLowerCase().startsWith(q) || c.name.toLowerCase().includes(q))) {
              if (!seen.has(c.code)) {
                seen.add(c.code);
                matches.push({
                  label: c.code,
                  insertText: c.code,
                  category: 'currency',
                  description: `${c.symbol} ${c.name}`,
                });
              }
            }
          }
          setSuggestions(matches.slice(0, 8));
          setSelectedSugIndex(0);
          setHasNavigatedSug(false);
          setShowSuggestions(matches.length > 0);
          return;
        }

        // 2. Physical Unit or Data Unit Conversion
        let sourceCategory: string | undefined;
        let sourceDimensions = evalRes.dimensions;

        if (evalRes.unit && unitRegistry.isUnit(evalRes.unit)) {
          const uDef = unitRegistry.resolveUnit(evalRes.unit);
          if (uDef) {
            sourceCategory = uDef.category;
            sourceDimensions = uDef.dimensions;
          }
        } else if (!isDimensionless(evalRes.dimensions)) {
          const dimKey = dimensionToKey(evalRes.dimensions);
          const known = KNOWN_DIMENSIONS[dimKey];
          if (known) {
            sourceCategory = known.name.toLowerCase();
          }
        }

        if (sourceCategory || !isDimensionless(sourceDimensions)) {
          const allSymbols = unitRegistry.getAllUnitSymbolsAndAliases();
          for (const u of allSymbols) {
            const uDef = unitRegistry.resolveUnit(u);
            if (!uDef) continue;

            // Only suggest units that share the exact physical dimension or category
            const categoryMatch = sourceCategory && uDef.category.toLowerCase() === sourceCategory.toLowerCase();
            const dimensionMatch = !isDimensionless(sourceDimensions) && areDimensionsEqual(sourceDimensions, uDef.dimensions);

            if (categoryMatch || dimensionMatch) {
              if (!q || u.toLowerCase().startsWith(q)) {
                if (!seen.has(u)) {
                  seen.add(u);
                  matches.push({
                    label: u,
                    insertText: u,
                    category: 'unit',
                    description: `${uDef.name} (${uDef.category})`,
                  });
                }
              }
            }
          }

          setSuggestions(matches.slice(0, 8));
          setSelectedSugIndex(0);
          setHasNavigatedSug(false);
          setShowSuggestions(matches.length > 0);
          return;
        }
      } catch {
        // Incomplete expression while typing - fall through to normal suggestions
      }
    }

    // --- CONTEXT 6: General Expressions & Commands ---
    // Find the current active word under cursor or at end of input
    const words = input.split(/[\s,()=+\-*/^]+/);
    const lastWord = words[words.length - 1];

    if (!lastWord || lastWord.length < 1) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    const q = lastWord.toLowerCase();
    const matches: Suggestion[] = [];

    // Commands (if at start of input)
    if (words.length === 1) {
      for (const cmd of BUILTIN_COMMANDS) {
        if (cmd.label.toLowerCase().startsWith(q)) {
          matches.push(cmd);
        }
      }
      // Also suggest formula command with existing formulas
      if ('formula'.startsWith(q)) {
        for (const f of formulas) {
          matches.push({
            label: `formula ${f.name}`,
            insertText: `formula ${f.name}`,
            category: 'formula',
            description: f.rawFormula,
          });
        }
      }
    }

    // Constants
    for (const [name, item] of constants.entries()) {
      if (name.startsWith(q)) {
        matches.push({
          label: item.name,
          insertText: item.name,
          category: 'constant',
          description: `const = ${item.value}${item.unit ? ' ' + item.unit : ''}`,
        });
      }
    }

    // Variables
    for (const [name, item] of variables.entries()) {
      if (name.startsWith(q)) {
        matches.push({
          label: item.name,
          insertText: item.name,
          category: 'variable',
          description: `= ${item.value}${item.unit ? ' ' + item.unit : ''}`,
        });
      }
    }

    // Functions
    for (const fn of BUILTIN_FUNCTIONS) {
      if (fn.label.toLowerCase().startsWith(q) || fn.insertText.toLowerCase().startsWith(q)) {
        matches.push(fn);
      }
    }

    // Units
    const allUnitSymbols = unitRegistry.getAllUnitSymbolsAndAliases();
    for (const u of allUnitSymbols) {
      if (u.toLowerCase().startsWith(q) && u.toLowerCase() !== q) {
        const resolved = unitRegistry.resolveUnit(u);
        matches.push({
          label: u,
          insertText: u,
          category: 'unit',
          description: resolved ? `${resolved.name} (${resolved.category})` : 'Unit',
        });
      }
    }

    // Currencies
    const currencies = currencyEngine.getSupportedCurrencies();
    for (const c of currencies) {
      if (c.code.toLowerCase().startsWith(q) && c.code.toLowerCase() !== q) {
        matches.push({
          label: c.code,
          insertText: c.code,
          category: 'currency',
          description: `${c.symbol} ${c.name}`,
        });
      }
    }

    setSuggestions(matches.slice(0, 8));
    setSelectedSugIndex(0);
    setHasNavigatedSug(false);
    setShowSuggestions(matches.length > 0);
  }, [input, variables, constants, formulas, interactivePrompt]);

  const handleApplySuggestion = (sug: Suggestion) => {
    setHasNavigatedSug(false);
    if (interactivePrompt) {
      onChange(sug.insertText);
      setShowSuggestions(false);
      inputRef.current?.focus();
      return;
    }

    const lowerInput = input.toLowerCase();

    // If suggestion is for a specific command prefix (formula, delete-formula, show, delete)
    if (
      lowerInput.startsWith('formula ') ||
      lowerInput.startsWith('delete-formula ') ||
      lowerInput.startsWith('del-formula ') ||
      lowerInput.startsWith('show ') ||
      lowerInput.startsWith('delete ') ||
      lowerInput.startsWith('del ')
    ) {
      onChange(sug.insertText);
      setShowSuggestions(false);
      inputRef.current?.focus();
      return;
    }

    // If suggestion is inside a conversion expression like '20GB to M'
    const convMatch = input.match(/^(.*?\s+(?:to|in|as)\s+)([a-zA-Z0-9µΩ°/]*)$/i);
    if (convMatch) {
      onChange(convMatch[1] + sug.label);
      setShowSuggestions(false);
      inputRef.current?.focus();
      return;
    }

    // General token replacement: replace last word
    const lastWordMatch = input.match(/[\w°/]+$/);
    if (lastWordMatch && lastWordMatch.index !== undefined) {
      const prefix = input.slice(0, lastWordMatch.index);
      onChange(prefix + sug.insertText);
    } else {
      onChange(input + sug.insertText);
    }
    setShowSuggestions(false);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const isAutocompletionOpen = showSuggestions && suggestions.length > 0;

    // Escape to cancel prompt or suggestions
    if (e.key === 'Escape') {
      e.preventDefault();
      if (showSuggestions) {
        setShowSuggestions(false);
        setHasNavigatedSug(false);
        return;
      }
      if (interactivePrompt && onCancelPrompt) {
        onCancelPrompt();
        return;
      }
    }

    // When autocompletion suggestions are open, arrow keys navigate suggestions
    if (isAutocompletionOpen) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedSugIndex((prev) => (prev + 1) % suggestions.length);
        setHasNavigatedSug(true);
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedSugIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
        setHasNavigatedSug(true);
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        handleApplySuggestion(suggestions[selectedSugIndex]);
        setHasNavigatedSug(false);
        return;
      }

      if (e.key === 'Enter') {
        // If user actively navigated the suggestions with arrows, Enter applies the suggestion
        if (hasNavigatedSug) {
          e.preventDefault();
          handleApplySuggestion(suggestions[selectedSugIndex]);
          setHasNavigatedSug(false);
          return;
        }
      }
    }

    // Up / Down arrow history navigation (when autocompletion is not open)
    if (!isAutocompletionOpen && !interactivePrompt) {
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (history.length === 0) return;

        if (historyIndex === -1) {
          setDraftInput(input);
          const newIdx = history.length - 1;
          setHistoryIndex(newIdx);
          onChange(history[newIdx]);
        } else if (historyIndex > 0) {
          const newIdx = historyIndex - 1;
          setHistoryIndex(newIdx);
          onChange(history[newIdx]);
        }
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (historyIndex === -1) return;

        if (historyIndex < history.length - 1) {
          const newIdx = historyIndex + 1;
          setHistoryIndex(newIdx);
          onChange(history[newIdx]);
        } else {
          setHistoryIndex(-1);
          onChange(draftInput);
        }
        return;
      }
    }

    // Enter to submit
    if (e.key === 'Enter') {
      e.preventDefault();
      const val = input.trim();
      if (!val && !interactivePrompt) return;

      onSubmit(input);
      setHistoryIndex(-1);
      setDraftInput('');
      setShowSuggestions(false);
      setHasNavigatedSug(false);
    }
  };

  // Auto ans preview indicator (disabled during interactive prompt)
  const trimmed = input.trim();
  const willAutoAns = !interactivePrompt && autoAnsAvailable && trimmed && ['+', '-', '*', '/', '^'].includes(trimmed[0]);

  // Compute interactive prompt label
  const getPromptBadge = () => {
    if (!interactivePrompt) return null;
    if (interactivePrompt.type === 'formula_create_var') {
      const sym = interactivePrompt.varSymbols[interactivePrompt.currentIndex];
      return (
        <div className="flex items-center justify-between text-[11px] text-amber-400 bg-amber-500/10 px-2 py-1 rounded border border-amber-500/20 mb-1">
          <span>[NEW FORMULA: {interactivePrompt.rawFormula}] Enter context/label for <b>{sym}</b>:</span>
          {onCancelPrompt && (
            <button onClick={onCancelPrompt} className="text-gray-400 hover:text-white flex items-center gap-1 text-[10px]">
              <XCircle className="w-3 h-3" /> cancel
            </button>
          )}
        </div>
      );
    }
    if (interactivePrompt.type === 'formula_create_name') {
      return (
        <div className="flex items-center justify-between text-[11px] text-purple-400 bg-purple-500/10 px-2 py-1 rounded border border-purple-500/20 mb-1">
          <span>[NEW FORMULA] Enter Formula Name (e.g. "rear camera"):</span>
          {onCancelPrompt && (
            <button onClick={onCancelPrompt} className="text-gray-400 hover:text-white flex items-center gap-1 text-[10px]">
              <XCircle className="w-3 h-3" /> cancel
            </button>
          )}
        </div>
      );
    }
    if (interactivePrompt.type === 'formula_create_category') {
      return (
        <div className="flex items-center justify-between text-[11px] text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded border border-emerald-500/20 mb-1">
          <span>[FOLDER] Enter Category (Electronics, Finance, Geometry, or Custom):</span>
          {onCancelPrompt && (
            <button onClick={onCancelPrompt} className="text-gray-400 hover:text-white flex items-center gap-1 text-[10px]">
              <XCircle className="w-3 h-3" /> cancel
            </button>
          )}
        </div>
      );
    }
    if (interactivePrompt.type === 'formula_run') {
      const sym = interactivePrompt.allVarSymbols[interactivePrompt.currentIndex];
      const varContext = interactivePrompt.formula.variables.find((v) => v.symbol === sym);
      const label = varContext ? `${varContext.label} (${sym})` : sym;
      return (
        <div className="flex items-center justify-between text-[11px] text-cyan-400 bg-cyan-500/10 px-2 py-1 rounded border border-cyan-500/20 mb-1">
          <span>
            [FORMULA: <b>{interactivePrompt.formula.name}</b>] Enter value for <b>{label}</b> or type <b>'calc'</b>:
          </span>
          {onCancelPrompt && (
            <button onClick={onCancelPrompt} className="text-gray-400 hover:text-white flex items-center gap-1 text-[10px]">
              <XCircle className="w-3 h-3" /> cancel
            </button>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="relative border-t border-terminal bg-terminal-panel p-2 flex flex-col font-mono select-none">
      {/* Autocomplete Popup */}
      {showSuggestions && suggestions.length > 0 && (
        <div className="absolute bottom-full mb-1 left-3 max-w-sm w-80 bg-terminal-card border border-terminal rounded-md shadow-2xl overflow-hidden z-50 text-xs">
          <div className="px-2 py-1 bg-terminal-panel border-b border-terminal text-[10px] text-gray-400 flex justify-between">
            <span>Suggestions [↑ / ↓ to navigate • Tab/Enter to apply]</span>
            <span>{suggestions.length} available</span>
          </div>
          <div className="max-h-48 overflow-y-auto p-1 space-y-0.5">
            {suggestions.map((sug, idx) => (
              <div
                key={idx}
                id={`sug-item-${idx}`}
                onClick={() => handleApplySuggestion(sug)}
                onMouseEnter={() => setSelectedSugIndex(idx)}
                className={`flex items-center justify-between px-2 py-1.5 rounded cursor-pointer transition-colors ${
                  idx === selectedSugIndex
                    ? 'bg-terminal-panel text-terminal-accent border border-terminal-accent/30 font-semibold'
                    : 'text-gray-300 hover:bg-terminal-panel/50'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className={`text-[9px] uppercase px-1 py-0.2 rounded ${
                      sug.category === 'command'
                        ? 'bg-amber-500/10 text-amber-400'
                        : sug.category === 'constant'
                        ? 'bg-yellow-500/10 text-yellow-400 font-bold'
                        : sug.category === 'formula'
                        ? 'bg-emerald-500/10 text-emerald-400 font-bold'
                        : sug.category === 'function'
                        ? 'bg-blue-500/10 text-blue-400'
                        : sug.category === 'variable'
                        ? 'bg-purple-500/10 text-purple-400'
                        : sug.category === 'unit'
                        ? 'bg-emerald-500/10 text-emerald-400'
                        : 'bg-cyan-500/10 text-cyan-400'
                    }`}
                  >
                    {sug.category}
                  </span>
                  <span>{sug.label}</span>
                </div>
                {sug.description && (
                  <span className="text-[10px] text-gray-500 truncate max-w-[120px]">{sug.description}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Interactive Prompt Context Banner */}
      {getPromptBadge()}

      {/* Auto-ans visual badge indicator */}
      {willAutoAns && (
        <div className="text-[11px] text-cyan-400/90 mb-1 flex items-center gap-1.5 pl-7 animate-pulse">
          <span>↳ Prepending previous result:</span>
          <span className="font-bold">ans {input}</span>
        </div>
      )}

      {/* Main Command Input Box */}
      <div className="flex items-center gap-2 bg-[#06080c] border border-terminal focus-within:border-terminal-accent rounded-md px-3 py-2 transition-all shadow-inner">
        <span className="text-terminal-accent font-bold text-sm glow-accent select-none flex items-center gap-1">
          &gt;
        </span>

        <input
          ref={inputRef}
          id="terminal-command-input"
          type="text"
          value={input}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            interactivePrompt
              ? interactivePrompt.type === 'formula_run'
                ? "Enter value or type 'calc'..."
                : "Type answer and press Enter..."
              : "Calculate, convert, save const/formula (e.g. const column=85 or formula-new D=(H*2)+CL)..."
          }
          className="flex-1 bg-transparent border-none text-gray-100 text-sm font-mono focus:outline-none placeholder-gray-600 select-text"
          autoFocus
          spellCheck={false}
        />

        <button
          onClick={() => {
            if (input.trim() || interactivePrompt) {
              onSubmit(input);
              setHistoryIndex(-1);
              setDraftInput('');
            }
          }}
          className="text-gray-400 hover:text-terminal-accent px-2 py-1 rounded bg-terminal-panel hover:bg-terminal-card border border-terminal text-xs flex items-center gap-1 transition-colors"
          title="Execute [Enter]"
        >
          <CornerDownLeft className="w-3.5 h-3.5" />
          <span className="text-[10px]">Enter</span>
        </button>
      </div>
    </div>
  );
};
