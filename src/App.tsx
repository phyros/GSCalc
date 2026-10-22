import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Decimal from 'decimal.js';
import { 
  CalculationEntry, 
  VariableItem, 
  UserConstant,
  FormulaDefinition,
  InteractivePromptState,
  UserSettings, 
  AngleMode, 
  FxRateState 
} from './types/calculator';
import { db } from './storage/db';
import { calcEngine, EvalContext } from './engine/calculator';
import { currencyEngine } from './engine/currency';
import { handleCommand, CommandContext } from './engine/commands';
import { solveFormula } from './engine/solver';
import { formatResultValue } from './utils/formatter';

import { Header } from './components/Header';
import { HistoryList } from './components/HistoryList';
import { CommandInput } from './components/CommandInput';
import { StatusBar } from './components/StatusBar';
import { VariablesPanel } from './components/VariablesPanel';
import { UnitHelpModal } from './components/UnitHelpModal';
import { SettingsModal } from './components/SettingsModal';
import { HelpModal } from './components/HelpModal';

import { BUILTIN_FORMULA_LIBRARY } from './engine/formulaLibrary';

// Seed default formula library if user has no saved formulas
const DEFAULT_FORMULAS: FormulaDefinition[] = BUILTIN_FORMULA_LIBRARY;

export const App: React.FC = () => {
  // App State
  const [history, setHistory] = useState<CalculationEntry[]>(() => db.getHistory());
  const [variables, setVariables] = useState<Map<string, VariableItem>>(() => {
    const settings = db.getSettings();
    if (settings.clearVarsOnExit) {
      db.clearVariables();
      return new Map();
    }
    return db.getVariables();
  });
  const [constants, setConstants] = useState<Map<string, UserConstant>>(() => db.getConstants());
  const [formulas, setFormulas] = useState<FormulaDefinition[]>(() => {
    const list = db.getFormulas();
    if (list.length === 0) {
      db.saveFormulas(DEFAULT_FORMULAS);
      return DEFAULT_FORMULAS;
    }
    return list;
  });
  const [settings, setSettings] = useState<UserSettings>(() => db.getSettings());
  const [commandInput, setCommandInput] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterFavoritesOnly, setFilterFavoritesOnly] = useState<boolean>(false);
  const [isPinned, setIsPinned] = useState<boolean>(false);

  // Interactive Prompt (Wizard for Formula Registration & Guided Execution)
  const [interactivePrompt, setInteractivePrompt] = useState<InteractivePromptState | null>(null);

  // Modals & Panels State
  const [isVariablesOpen, setIsVariablesOpen] = useState<boolean>(false);
  const [isUnitHelpOpen, setIsUnitHelpOpen] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isHelpOpen, setIsHelpOpen] = useState<boolean>(false);

  // Currency State
  const [fxState, setFxState] = useState<FxRateState>(() => currencyEngine.getState());
  const [isRefreshingFx, setIsRefreshingFx] = useState<boolean>(false);

  // Derive last valid numerical ans from history
  const ansEntry = useMemo(() => {
    for (let i = history.length - 1; i >= 0; i--) {
      const e = history[i];
      if (e.type !== 'error' && e.type !== 'command' && e.result) {
        return e;
      }
    }
    return undefined;
  }, [history]);

  const currentAnsDecimal = useMemo(() => {
    if (!ansEntry) return undefined;
    try {
      return new Decimal(ansEntry.result);
    } catch {
      return undefined;
    }
  }, [ansEntry]);

  // Handle clear variables on exit window listener
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (settings.clearVarsOnExit) {
        db.clearVariables();
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [settings.clearVarsOnExit]);

  // Apply Theme class to document root
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove(
      'theme-matrix',
      'theme-cyber-amber',
      'theme-slate',
      'theme-tokyo-night',
      'theme-dracula'
    );
    root.classList.add(`theme-${settings.theme}`);
  }, [settings.theme]);

  // Persist settings whenever changed
  const handleUpdateSettings = (newSettings: UserSettings) => {
    setSettings(newSettings);
    db.saveSettings(newSettings);
  };

  // Persist variables whenever changed
  const updateVariablesMap = useCallback(
    (updater: (prev: Map<string, VariableItem>) => Map<string, VariableItem>) => {
      setVariables((prev) => {
        const next = updater(prev);
        db.saveVariables(next);
        return next;
      });
    },
    []
  );

  // Persist constants whenever changed
  const updateConstantsMap = useCallback(
    (updater: (prev: Map<string, UserConstant>) => Map<string, UserConstant>) => {
      setConstants((prev) => {
        const next = updater(prev);
        db.saveConstants(next);
        return next;
      });
    },
    []
  );

  // Direct Constant Set
  const handleSetConstant = (name: string, valueStr: string) => {
    try {
      const evalCtx: EvalContext = {
        ans: currentAnsDecimal,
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
        angleMode: settings.angleMode,
        decimalPlaces: settings.decimalPlaces,
        engineering: settings.engineeringNotation,
      };
      const res = calcEngine.execute(`const ${name} = ${valueStr}`, evalCtx);
      updateConstantsMap((prev) => {
        const next = new Map(prev);
        next.set(name.toLowerCase(), {
          name,
          value: res.result,
          numericValue: res.numericResult || 0,
          unit: res.unit,
          updatedAt: Date.now(),
        });
        return next;
      });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDeleteConstant = (name: string) => {
    updateConstantsMap((prev) => {
      const next = new Map(prev);
      next.delete(name.toLowerCase());
      return next;
    });
  };

  // Variable Actions
  const handleSetVariable = (name: string, valueStr: string) => {
    try {
      const evalCtx: EvalContext = {
        ans: currentAnsDecimal,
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
        angleMode: settings.angleMode,
      };
      const res = calcEngine.execute(`${name} = ${valueStr}`, evalCtx);
      updateVariablesMap((prev) => {
        const next = new Map(prev);
        next.set(name.toLowerCase(), {
          name,
          value: res.result,
          numericValue: res.numericResult || 0,
          unit: res.unit,
          updatedAt: Date.now(),
        });
        return next;
      });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDeleteVariable = (name: string) => {
    updateVariablesMap((prev) => {
      const next = new Map(prev);
      next.delete(name.toLowerCase());
      return next;
    });
  };

  const handleClearVariables = () => {
    updateVariablesMap(() => new Map());
    db.clearVariables();
  };

  // Formula Actions
  const handleDeleteFormula = (name: string) => {
    const nextList = db.deleteFormula(name);
    setFormulas(nextList);
  };

  const handleRunFormulaFromPanel = (formula: FormulaDefinition) => {
    const allSymbols = formula.variables.map((v) => v.symbol);
    setInteractivePrompt({
      type: 'formula_run',
      formula,
      allVarSymbols: allSymbols,
      currentIndex: 0,
      values: {},
    });
    setCommandInput('');
    setIsVariablesOpen(false);

    // Automatically focus the input area so user can start typing immediately
    setTimeout(() => {
      const inputEl = document.getElementById('terminal-command-input') as HTMLInputElement | null;
      inputEl?.focus();
    }, 50);

    const firstSym = allSymbols[0];
    const firstLabel = formula.variables.find((v) => v.symbol === firstSym)?.label || firstSym;

    const entry: CalculationEntry = {
      id: crypto.randomUUID(),
      calcNumber: nextCalcNumber,
      rawInput: `formula ${formula.name}`,
      resolvedInput: `formula ${formula.name}`,
      result: `Loaded formula: ${formula.name} [${formula.rawFormula}]\nVariables:\n${formula.variables.map((v) => `  • ${v.symbol}: ${v.label}`).join('\n')}\n\nEnter value for ${firstLabel} (${firstSym}) or type 'calc':`,
      displayResult: `Formula: ${formula.name} [${formula.rawFormula}]`,
      type: 'command',
      timestamp: Date.now(),
      rawFormula: formula.rawFormula,
    };
    setHistory(db.addCalculation(entry));
  };

  // Next calculation sequential number
  const nextCalcNumber = useMemo(() => {
    if (history.length === 0) return 1;
    return history[history.length - 1].calcNumber + 1;
  }, [history]);

  // Handle FX Rate Refresh
  const handleRefreshFx = useCallback(async () => {
    setIsRefreshingFx(true);
    try {
      const res = await currencyEngine.refreshRates();
      setFxState({ ...res.state });
      const eur = (res.state.rates['EUR'] || 0.8909).toFixed(4);
      const gbp = (res.state.rates['GBP'] || 0.7502).toFixed(4);
      const bhd = (res.state.rates['BHD'] || 0.377088).toFixed(4);
      const jpy = (res.state.rates['JPY'] || 158.24).toFixed(2);
      const cad = (res.state.rates['CAD'] || 1.4074).toFixed(4);

      const entry: CalculationEntry = {
        id: crypto.randomUUID(),
        calcNumber: nextCalcNumber,
        rawInput: 'refresh-rates',
        resolvedInput: 'refresh-rates',
        result: `${res.message}\nSource: ${res.source}\nStatus: ${res.state.status.toUpperCase()}\nBase: USD\n• 1 USD = ${eur} EUR (or 1 EUR = ${(1 / Number(eur)).toFixed(4)} USD)\n• 1 USD = ${gbp} GBP (or 1 GBP = ${(1 / Number(gbp)).toFixed(4)} USD)\n• 1 USD = ${bhd} BHD (or 1 BHD = ${(1 / Number(bhd)).toFixed(4)} USD)\n• 1 USD = ${jpy} JPY\n• 1 USD = ${cad} CAD`,
        displayResult: `FX Updated: ${res.state.status.toUpperCase()} (${res.source})`,
        type: 'command',
        timestamp: Date.now(),
      };
      setHistory(db.addCalculation(entry));
    } catch (err: unknown) {
      console.error(err);
    } finally {
      setIsRefreshingFx(false);
    }
  }, [nextCalcNumber]);

  // Cancel interactive prompt
  const handleCancelPrompt = () => {
    setInteractivePrompt(null);
    setCommandInput('');
    const entry: CalculationEntry = {
      id: crypto.randomUUID(),
      calcNumber: nextCalcNumber,
      rawInput: 'cancel',
      resolvedInput: 'cancel',
      result: 'Interactive wizard cancelled.',
      displayResult: 'Interactive wizard cancelled.',
      type: 'command',
      timestamp: Date.now(),
    };
    setHistory(db.addCalculation(entry));
  };

  // Submit & execute input
  const handleExecuteInput = useCallback(
    (rawInput: string, recalculatedFromId?: string) => {
      const trimmed = rawInput.trim();

      // --- SECTION 1: Handle Active Interactive Prompt ---
      if (interactivePrompt) {
        if (trimmed.toLowerCase() === 'cancel') {
          handleCancelPrompt();
          return;
        }

        // Subcase 1: Formula Creation - Variable Labels
        if (interactivePrompt.type === 'formula_create_var') {
          const { rawFormula, leftSide, rightSide, varSymbols, currentIndex, labels } = interactivePrompt;
          const currentSym = varSymbols[currentIndex];
          const newLabels = { ...labels, [currentSym]: trimmed || currentSym };

          if (currentIndex + 1 < varSymbols.length) {
            const nextSym = varSymbols[currentIndex + 1];
            setInteractivePrompt({
              type: 'formula_create_var',
              rawFormula,
              leftSide,
              rightSide,
              varSymbols,
              currentIndex: currentIndex + 1,
              labels: newLabels,
            });
            setCommandInput('');

            const entry: CalculationEntry = {
              id: crypto.randomUUID(),
              calcNumber: nextCalcNumber,
              rawInput: trimmed,
              resolvedInput: `${currentSym} = ${trimmed}`,
              result: `${currentSym}: ${trimmed}\n\nNext: ${nextSym} = ? (Enter description/context):`,
              displayResult: `${currentSym}: ${trimmed}`,
              type: 'command',
              timestamp: Date.now(),
            };
            setHistory(db.addCalculation(entry));
            return;
          } else {
            // All variables labeled! Now ask for Formula Name
            setInteractivePrompt({
              type: 'formula_create_name',
              rawFormula,
              leftSide,
              rightSide,
              varSymbols,
              labels: newLabels,
            });
            setCommandInput('');

            const entry: CalculationEntry = {
              id: crypto.randomUUID(),
              calcNumber: nextCalcNumber,
              rawInput: trimmed,
              resolvedInput: `${currentSym} = ${trimmed}`,
              result: `${currentSym}: ${trimmed}\n\nAll variable descriptions collected.\nFormula name? (Enter name, e.g. "rear camera"):`,
              displayResult: `${currentSym}: ${trimmed}`,
              type: 'command',
              timestamp: Date.now(),
            };
            setHistory(db.addCalculation(entry));
            return;
          }
        }

        // Subcase 2: Formula Creation - Name -> Transition to Category
        if (interactivePrompt.type === 'formula_create_name') {
          const { rawFormula, leftSide, rightSide, varSymbols, labels } = interactivePrompt;
          const formulaName = trimmed || `Formula ${formulas.length + 1}`;

          setInteractivePrompt({
            type: 'formula_create_category',
            rawFormula,
            leftSide,
            rightSide,
            varSymbols,
            labels,
            formulaName,
          });
          setCommandInput('');

          const entry: CalculationEntry = {
            id: crypto.randomUUID(),
            calcNumber: nextCalcNumber,
            rawInput: trimmed,
            resolvedInput: `formula name: "${formulaName}"`,
            result: `Name: "${formulaName}"\n\nEnter Folder/Category? (e.g. "Electronics", "Finance", "Geometry", or press Enter for "Custom"):`,
            displayResult: `Name: "${formulaName}"`,
            type: 'command',
            timestamp: Date.now(),
          };
          setHistory(db.addCalculation(entry));
          return;
        }

        // Subcase 2b: Formula Creation - Category
        if (interactivePrompt.type === 'formula_create_category') {
          const { rawFormula, leftSide, rightSide, varSymbols, labels, formulaName } = interactivePrompt;
          const category = trimmed || 'Custom';

          const newFormula: FormulaDefinition = {
            id: `formula-${Date.now()}`,
            name: formulaName,
            category,
            rawFormula,
            leftSide,
            rightSide,
            variables: varSymbols.map((sym) => ({
              symbol: sym,
              label: labels[sym] || sym,
            })),
            createdAt: Date.now(),
          };

          const updatedFormulas = db.addFormula(newFormula);
          setFormulas(updatedFormulas);
          setInteractivePrompt(null);
          setCommandInput('');

          const entry: CalculationEntry = {
            id: crypto.randomUUID(),
            calcNumber: nextCalcNumber,
            rawInput: trimmed,
            resolvedInput: `category: "${category}"`,
            result: `Formula registered successfully!\nFolder: [${category}]\nName: "${formulaName}"\nFormula: ${rawFormula}\nVariables:\n${newFormula.variables.map((v) => `  • ${v.symbol}: ${v.label}`).join('\n')}\n\nTo use it, type: formula ${formulaName}`,
            displayResult: `Saved to [${category}]: "${formulaName}" [${rawFormula}]`,
            type: 'command',
            timestamp: Date.now(),
            rawFormula: rawFormula,
          };
          setHistory(db.addCalculation(entry));
          return;
        }

        // Subcase 3: Formula Run - Values & "calc"
        if (interactivePrompt.type === 'formula_run') {
          const { formula, allVarSymbols, currentIndex, values, targetCalcVar } = interactivePrompt;
          const currentSym = allVarSymbols[currentIndex];
          const isCalc = trimmed.toLowerCase() === 'calc';

          let nextTarget = targetCalcVar;
          const newValues = { ...values };

          if (isCalc) {
            nextTarget = currentSym;
          } else {
            newValues[currentSym] = trimmed;
          }

          if (currentIndex + 1 < allVarSymbols.length) {
            const nextSym = allVarSymbols[currentIndex + 1];
            const nextContext = formula.variables.find((v) => v.symbol === nextSym);
            const nextLabel = nextContext ? `${nextContext.label} (${nextSym})` : nextSym;

            setInteractivePrompt({
              type: 'formula_run',
              formula,
              allVarSymbols,
              currentIndex: currentIndex + 1,
              values: newValues,
              targetCalcVar: nextTarget,
            });
            setCommandInput('');

            const entry: CalculationEntry = {
              id: crypto.randomUUID(),
              calcNumber: nextCalcNumber,
              rawInput: trimmed,
              resolvedInput: `${currentSym} = ${isCalc ? 'calc' : trimmed}`,
              result: `${currentSym} = ${isCalc ? 'calc (solve target)' : trimmed}\n\nEnter value for ${nextLabel} or type 'calc':`,
              displayResult: `${currentSym} = ${isCalc ? 'calc' : trimmed}`,
              type: 'command',
              timestamp: Date.now(),
            };
            setHistory(db.addCalculation(entry));
            return;
          } else {
            // All variables collected! Now solve the formula!
            setInteractivePrompt(null);
            setCommandInput('');

            const solveTarget = nextTarget || formula.leftSide;
            try {
              const solved = solveFormula({
                leftSide: formula.leftSide,
                rightSide: formula.rightSide,
                values: newValues,
                targetVar: solveTarget,
                angleMode: settings.angleMode,
              });

              const targetContext = formula.variables.find((v) => v.symbol === solveTarget);
              const targetLabel = targetContext?.label || solveTarget;

              const formattedVal = formatResultValue(
                solved.result.toString(),
                settings.decimalPlaces,
                settings.engineeringNotation
              );

              // Compact inputs line: I=20, R=10
              const inputsStr = Object.entries(newValues)
                .map(([s, val]) => `${s}=${val}`)
                .join(', ');

              // Substituted formula: 200 = 20 * 10
              const allValuesMap: Record<string, string> = { ...newValues, [solveTarget]: formattedVal };
              const substitutedFormula = formula.rawFormula.replace(/\b([a-zA-Z_][a-zA-Z0-9_]*)\b/g, (match) => {
                return allValuesMap[match] !== undefined ? allValuesMap[match] : match;
              });

              const infoLines = [
                `Formula: "${formula.name}" Inputs: ${inputsStr}`,
                formula.rawFormula,
                substitutedFormula,
              ];

              const entry: CalculationEntry = {
                id: crypto.randomUUID(),
                calcNumber: nextCalcNumber,
                rawInput: `formula ${formula.name} [solved for ${solveTarget}]`,
                resolvedInput: `${formula.rawFormula} -> solve(${solveTarget})`,
                result: formattedVal,
                displayResult: `${targetLabel} (${solveTarget}) = ${formattedVal}`,
                numericResult: solved.result.toNumber(),
                type: 'math',
                conversionInfo: infoLines.join('\n'),
                timestamp: Date.now(),
                rawFormula: formula.rawFormula,
              };

              setHistory(db.addCalculation(entry));
            } catch (err: unknown) {
              const errorMsg = err instanceof Error ? err.message : String(err);
              const entry: CalculationEntry = {
                id: crypto.randomUUID(),
                calcNumber: nextCalcNumber,
                rawInput: `formula ${formula.name}`,
                resolvedInput: formula.rawFormula,
                result: errorMsg,
                displayResult: errorMsg,
                type: 'error',
                error: errorMsg,
                timestamp: Date.now(),
                rawFormula: formula.rawFormula,
              };
              setHistory(db.addCalculation(entry));
            }
            return;
          }
        }
      }

      // --- SECTION 2: Standard Command or Calculation ---
      if (!trimmed) return;

      // Check if command
      const cmdCtx: CommandContext = {
        variables,
        setVariables: (updater) => {
          if (typeof updater === 'function') {
            updateVariablesMap(updater);
          } else {
            db.saveVariables(updater);
            setVariables(updater);
          }
        },
        constants,
        setConstants: (updater) => {
          if (typeof updater === 'function') {
            updateConstantsMap(updater);
          } else {
            db.saveConstants(updater);
            setConstants(updater);
          }
        },
        formulas,
        setFormulas: (updater) => {
          if (typeof updater === 'function') {
            setFormulas((prev) => {
              const next = updater(prev);
              db.saveFormulas(next);
              return next;
            });
          } else {
            db.saveFormulas(updater);
            setFormulas(updater);
          }
        },
        clearHistory: () => {
          db.clearHistory();
          setHistory([]);
        },
        angleMode: settings.angleMode,
        setAngleMode: (mode: AngleMode) => handleUpdateSettings({ ...settings, angleMode: mode }),
        openUnitHelp: () => setIsUnitHelpOpen(true),
        openHelp: () => setIsHelpOpen(true),
        openSettings: () => setIsSettingsOpen(true),
        toggleVariablesPanel: () => setIsVariablesOpen((prev) => !prev),
        startInteractivePrompt: (state) => setInteractivePrompt(state),
        triggerRefreshFx: handleRefreshFx,
      };

      const cmdResult = handleCommand(trimmed, cmdCtx);
      if (cmdResult.handled) {
        if (cmdResult.error || cmdResult.output) {
          const entry: CalculationEntry = {
            id: crypto.randomUUID(),
            calcNumber: nextCalcNumber,
            rawInput: trimmed,
            resolvedInput: trimmed,
            result: cmdResult.error || cmdResult.output || '',
            displayResult: cmdResult.error || cmdResult.output || '',
            type: cmdResult.error ? 'error' : 'command',
            timestamp: Date.now(),
            error: cmdResult.error,
            rawFormula: cmdResult.rawFormula,
          };
          const nextHist = db.addCalculation(entry);
          setHistory(nextHist);
        }
        setCommandInput('');
        return;
      }

      // Execute calculation engine
      try {
        const evalCtx: EvalContext = {
          ans: currentAnsDecimal,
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
          angleMode: settings.angleMode,
          decimalPlaces: settings.decimalPlaces,
          engineering: settings.engineeringNotation,
        };

        const res = calcEngine.execute(trimmed, evalCtx);

        // Format numerical display if requested
        let formattedDisplay = res.displayResult;
        if (res.type === 'math' && !res.unit) {
          formattedDisplay = formatResultValue(
            res.result,
            settings.decimalPlaces,
            settings.engineeringNotation
          );
        }

        // If constant assignment, save to permanent constants!
        if (res.isConstant && res.assignedConst) {
          updateConstantsMap((prev) => {
            const next = new Map(prev);
            next.set(res.assignedConst!.toLowerCase(), {
              name: res.assignedConst!,
              value: res.result,
              numericValue: res.numericResult || 0,
              unit: res.unit,
              updatedAt: Date.now(),
            });
            return next;
          });
        } else if (res.type === 'assignment' && res.assignedVar) {
          // If variable assignment, save to temporary variables
          updateVariablesMap((prev) => {
            const next = new Map(prev);
            next.set(res.assignedVar!.toLowerCase(), {
              name: res.assignedVar!,
              value: res.result,
              numericValue: res.numericResult || 0,
              unit: res.unit,
              updatedAt: Date.now(),
            });
            return next;
          });
        }

        const entry: CalculationEntry = {
          id: crypto.randomUUID(),
          calcNumber: nextCalcNumber,
          rawInput: trimmed,
          resolvedInput: res.resolvedInput,
          result: res.result,
          displayResult: formattedDisplay,
          numericResult: res.numericResult,
          type: res.type,
          unit: res.unit,
          targetUnit: res.targetUnit,
          conversionInfo: res.conversionInfo,
          calculationLog: res.calculationLog,
          timestamp: Date.now(),
          recalculatedFromId,
        };

        const nextHist = db.addCalculation(entry);
        setHistory(nextHist);
        setCommandInput('');
      } catch (err: unknown) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        const entry: CalculationEntry = {
          id: crypto.randomUUID(),
          calcNumber: nextCalcNumber,
          rawInput: trimmed,
          resolvedInput: trimmed,
          result: errorMsg,
          displayResult: errorMsg,
          type: 'error',
          timestamp: Date.now(),
          error: errorMsg,
          recalculatedFromId,
        };
        const nextHist = db.addCalculation(entry);
        setHistory(nextHist);
      }
    },
    [
      interactivePrompt,
      variables,
      constants,
      formulas,
      settings,
      currentAnsDecimal,
      nextCalcNumber,
      updateVariablesMap,
      updateConstantsMap,
    ]
  );

  // Recalculate entry
  const handleEditRecalculate = (entry: CalculationEntry) => {
    setCommandInput(entry.rawInput);
  };

  // Toggle favorite
  const handleToggleFavorite = (id: string) => {
    const entry = history.find((e) => e.id === id);
    if (!entry) return;
    const nextHist = db.updateCalculation(id, { isFavorite: !entry.isFavorite });
    setHistory(nextHist);
  };

  // Delete history entry
  const handleDeleteEntry = (id: string) => {
    const nextHist = db.deleteCalculation(id);
    setHistory(nextHist);
  };

  // Clear history
  const handleClearHistory = () => {
    db.clearHistory();
    setHistory([]);
  };

  // Insert into command input
  const handleInsertInput = (text: string, replace: boolean = false) => {
    if (replace && interactivePrompt) {
      setInteractivePrompt(null);
    }
    setCommandInput((prev) => (replace || !prev ? text : `${prev} ${text}`));
    setTimeout(() => {
      const inputEl = document.getElementById('terminal-command-input') as HTMLInputElement | null;
      if (inputEl) {
        inputEl.focus();
        inputEl.setSelectionRange(inputEl.value.length, inputEl.value.length);
      }
    }, 50);
  };

  // Keyboard shortcut listener (Ctrl+L clear screen, Ctrl+F focus search)
  useEffect(() => {
    const handleGlobalKeys = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        handleClearHistory();
      }
    };
    window.addEventListener('keydown', handleGlobalKeys);
    return () => window.removeEventListener('keydown', handleGlobalKeys);
  }, []);

  // History inputs list for arrow-key navigation
  const commandHistoryList = useMemo(() => {
    return history.map((e) => e.rawInput);
  }, [history]);

  return (
    <div className="h-screen w-screen flex flex-col bg-terminal-bg text-terminal-text overflow-hidden font-mono antialiased">
      {/* Header */}
      <Header
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        angleMode={settings.angleMode}
        onAngleModeToggle={() =>
          handleUpdateSettings({
            ...settings,
            angleMode: settings.angleMode === 'rad' ? 'deg' : 'rad',
          })
        }
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenHelp={() => setIsHelpOpen(true)}
        onOpenUnitHelp={() => setIsUnitHelpOpen(true)}
        onToggleVariables={() => setIsVariablesOpen((prev) => !prev)}
        isVariablesOpen={isVariablesOpen}
        variablesCount={variables.size + constants.size + formulas.length}
        isPinned={isPinned}
        onTogglePin={() => setIsPinned((prev) => !prev)}
      />

      {/* Main Workspace Area with History & Collapsible Memory Panel */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        {/* Calculation History */}
        <HistoryList
          entries={history}
          searchQuery={searchQuery}
          onInsertInput={handleInsertInput}
          onEditRecalculate={handleEditRecalculate}
          onToggleFavorite={handleToggleFavorite}
          onDelete={handleDeleteEntry}
          onClearHistory={handleClearHistory}
          filterFavoritesOnly={filterFavoritesOnly}
          onToggleFavoritesFilter={() => setFilterFavoritesOnly((prev) => !prev)}
        />

        {/* Collapsible Variables, Constants & Formulas Panel */}
        <VariablesPanel
          isOpen={isVariablesOpen}
          onClose={() => setIsVariablesOpen(false)}
          variables={variables}
          constants={constants}
          formulas={formulas}
          onInsert={handleInsertInput}
          onDeleteVariable={handleDeleteVariable}
          onClearVariables={handleClearVariables}
          onSetVariable={handleSetVariable}
          onDeleteConstant={handleDeleteConstant}
          onSetConstant={handleSetConstant}
          onDeleteFormula={handleDeleteFormula}
          onRunFormula={handleRunFormulaFromPanel}
        />
      </div>

      {/* Command Input Field with Prompt Wizard Support */}
      <CommandInput
        input={commandInput}
        onChange={setCommandInput}
        onSubmit={handleExecuteInput}
        onCancelPrompt={handleCancelPrompt}
        history={commandHistoryList}
        variables={variables}
        constants={constants}
        formulas={formulas}
        autoAnsAvailable={!!ansEntry}
        interactivePrompt={interactivePrompt}
      />

      {/* Status Bar */}
      <StatusBar
        ans={ansEntry ? ansEntry.displayResult || ansEntry.result : undefined}
        fxState={fxState}
        isRefreshing={isRefreshingFx}
        angleMode={settings.angleMode}
        onRefreshFx={handleRefreshFx}
        onAnsClick={() => {
          if (ansEntry) handleInsertInput(ansEntry.result);
        }}
      />

      {/* Modals */}
      <UnitHelpModal
        isOpen={isUnitHelpOpen}
        onClose={() => setIsUnitHelpOpen(false)}
        onInsert={handleInsertInput}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onReloadData={() => {
          setHistory(db.getHistory());
          setVariables(db.getVariables());
          setConstants(db.getConstants());
          setFormulas(db.getFormulas());
          setSettings(db.getSettings());
        }}
      />

      <HelpModal
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
        onInsertExample={(example) => setCommandInput(example)}
      />
    </div>
  );
};
