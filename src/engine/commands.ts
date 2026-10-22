import { 
  VariableItem, 
  UserConstant, 
  FormulaDefinition, 
  AngleMode, 
  InteractivePromptState 
} from '../types/calculator';
import { currencyEngine } from './currency';
import { db } from '../storage/db';

export interface CommandContext {
  variables: Map<string, VariableItem>;
  setVariables: (updater: (prev: Map<string, VariableItem>) => Map<string, VariableItem>) => void;
  constants: Map<string, UserConstant>;
  setConstants: (updater: (prev: Map<string, UserConstant>) => Map<string, UserConstant>) => void;
  formulas: FormulaDefinition[];
  setFormulas: (updater: (prev: FormulaDefinition[]) => FormulaDefinition[]) => void;
  clearHistory: () => void;
  angleMode: AngleMode;
  setAngleMode: (mode: AngleMode) => void;
  openUnitHelp: () => void;
  openHelp: () => void;
  openSettings: () => void;
  toggleVariablesPanel: () => void;
  startInteractivePrompt: (state: InteractivePromptState) => void;
  triggerRefreshFx?: () => Promise<void>;
}

export interface CommandResult {
  handled: boolean;
  output?: string;
  error?: string;
  openModal?: 'help' | 'unit-help' | 'settings' | 'variables';
  rawFormula?: string;
}

export function extractFormulaVariables(formula: string): { leftSide: string; rightSide: string; symbols: string[] } {
  const parts = formula.split('=');
  if (parts.length !== 2) {
    throw new Error('Formula must have format: left = right (e.g. D=(H*2)+CL)');
  }

  const leftSide = parts[0].trim();
  const rightSide = parts[1].trim();

  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(leftSide)) {
    throw new Error(`Left side of formula must be a valid variable identifier, got "${leftSide}"`);
  }

  const mathFunctionsAndConstants = new Set([
    'ans', 'pi', 'e',
    'sqrt', 'abs', 'round', 'floor', 'ceil',
    'sin', 'cos', 'tan', 'asin', 'acos', 'atan',
    'log', 'ln', 'exp', 'factorial', 'min', 'max', 'sum', 'avg'
  ]);
  const lowercaseKeywords = new Set(['to', 'in', 'as', 'of', 'const']);

  const matches = formula.match(/[a-zA-Z_][a-zA-Z0-9_]*/g) || [];
  const distinctSymbols: string[] = [];
  const seen = new Set<string>();

  for (const sym of matches) {
    const lower = sym.toLowerCase();
    // Mathematical functions and constants (sin, pi, ans) are reserved regardless of casing.
    // Language keywords ('to', 'in', 'as', 'of') are only reserved when strictly lowercase.
    // Capitalized identifiers like 'To', 'In', 'As' are valid variable names.
    const isReserved = mathFunctionsAndConstants.has(lower) || (lowercaseKeywords.has(sym) && sym === lower);
    if (!isReserved && !seen.has(sym)) {
      seen.add(sym);
      distinctSymbols.push(sym);
    }
  }

  return { leftSide, rightSide, symbols: distinctSymbols };
}

export function handleCommand(input: string, ctx: CommandContext): CommandResult {
  const trimmed = input.trim();
  const parts = trimmed.split(/\s+/);
  const cmd = parts[0]?.toLowerCase();
  const arg1 = parts[1];
  const restArgs = parts.slice(1).join(' ');

  // Help command
  if (cmd === 'help' || cmd === '?') {
    ctx.openHelp();
    return {
      handled: true,
      output: 'Opening interactive Help Guide...\nType "formulas" for formulas, "vars" for variables, "consts" for constants.',
      openModal: 'help',
    };
  }

  // Unit Help command
  if (cmd === 'unit-help' || cmd === 'units') {
    ctx.openUnitHelp();
    return {
      handled: true,
      output: 'Opening Unit Conversion Reference Guide...',
      openModal: 'unit-help',
    };
  }

  // Settings command
  if (cmd === 'settings' || cmd === 'config') {
    ctx.openSettings();
    return {
      handled: true,
      output: 'Opening Settings...',
      openModal: 'settings',
    };
  }

  // Variables commands
  if (cmd === 'variables' || cmd === 'vars') {
    if (ctx.variables.size === 0) {
      return {
        handled: true,
        output: 'No temporary variables currently set.\nAssign variables with syntax: name = expression (e.g. price = 1250)\nNote: Variables can be cleared; use "const name = value" for permanent values.',
      };
    }
    const lines: string[] = ['Active Variables (temporary, can be purged):'];
    const maxLen = Math.max(...Array.from(ctx.variables.keys()).map((k) => k.length), 4);
    for (const [name, item] of ctx.variables.entries()) {
      const paddedName = name.padEnd(maxLen + 4, ' ');
      const unitStr = item.unit ? ` ${item.unit}` : '';
      lines.push(`  ${paddedName}= ${item.value}${unitStr}`);
    }
    return {
      handled: true,
      output: lines.join('\n'),
    };
  }

  // Clear / Purge all variables
  if (cmd === 'clear-vars' || cmd === 'clearvars' || cmd === 'purge-vars') {
    ctx.setVariables(() => new Map());
    db.clearVariables();
    return {
      handled: true,
      output: 'All temporary variables have been purged.\n(Permanent constants remain intact).',
    };
  }

  // --- CONSTANTS COMMANDS ---
  if (cmd === 'constants' || cmd === 'consts') {
    if (ctx.constants.size === 0) {
      return {
        handled: true,
        output: 'No permanent constants defined yet.\nDefine a constant with: const name = value (e.g. const column = 85)',
      };
    }
    const lines: string[] = ['Permanent Constants (preserved across resets & variable purges):'];
    const maxLen = Math.max(...Array.from(ctx.constants.keys()).map((k) => k.length), 4);
    for (const [name, item] of ctx.constants.entries()) {
      const paddedName = name.padEnd(maxLen + 4, ' ');
      const unitStr = item.unit ? ` ${item.unit}` : '';
      lines.push(`  const ${paddedName}= ${item.value}${unitStr}`);
    }
    return {
      handled: true,
      output: lines.join('\n'),
    };
  }

  // Delete a constant
  if (cmd === 'delete-const' || cmd === 'del-const') {
    if (!arg1) {
      return { handled: true, error: 'Usage: delete-const <constant_name>' };
    }
    const key = arg1.toLowerCase();
    if (!ctx.constants.has(key)) {
      return { handled: true, error: `Constant "${arg1}" does not exist.` };
    }
    ctx.setConstants((prev) => {
      const next = new Map(prev);
      next.delete(key);
      db.saveConstants(next);
      return next;
    });
    return {
      handled: true,
      output: `Constant "${arg1}" has been deleted.`,
    };
  }

  // Clear all constants
  if (cmd === 'clear-consts') {
    ctx.setConstants(() => new Map());
    db.clearConstants();
    return {
      handled: true,
      output: 'All permanent user constants have been cleared.',
    };
  }

  // Show specific variable or constant
  if (cmd === 'show') {
    if (!arg1) {
      return { handled: true, error: 'Usage: show <name>' };
    }
    const key = arg1.toLowerCase();
    const cItem = ctx.constants.get(key);
    if (cItem) {
      return {
        handled: true,
        output: `Constant: ${cItem.name} = ${cItem.value}${cItem.unit ? ' ' + cItem.unit : ''} (Permanent)`,
      };
    }
    const vItem = ctx.variables.get(key);
    if (vItem) {
      return {
        handled: true,
        output: `Variable: ${vItem.name} = ${vItem.value}${vItem.unit ? ' ' + vItem.unit : ''} (Updated: ${new Date(vItem.updatedAt).toLocaleTimeString()})`,
      };
    }
    return { handled: true, error: `Identifier "${arg1}" is not defined.` };
  }

  // Delete specific variable
  if (cmd === 'delete' || cmd === 'del' || cmd === 'unset') {
    if (!arg1) {
      return { handled: true, error: 'Usage: delete <variable_name>' };
    }
    const key = arg1.toLowerCase();
    if (!ctx.variables.has(key)) {
      return { handled: true, error: `Variable "${arg1}" does not exist.` };
    }
    ctx.setVariables((prev) => {
      const next = new Map(prev);
      next.delete(key);
      db.saveVariables(next);
      return next;
    });
    return {
      handled: true,
      output: `Variable "${arg1}" has been deleted.`,
    };
  }

  // --- FORMULAS & LIBRARY COMMANDS ---
  // List formulas organized in folders
  if (cmd === 'formulas' || cmd === 'library' || cmd === 'list-formulas') {
    if (ctx.formulas.length === 0) {
      return {
        handled: true,
        output: 'Formula library is empty.\nCreate one with: formula-new <expression>\nExample: formula-new D=(H*2)+CL',
      };
    }

    const folderFilter = arg1?.toLowerCase();
    const categoriesMap = new Map<string, FormulaDefinition[]>();

    for (const f of ctx.formulas) {
      const cat = f.category || 'General';
      if (folderFilter && !cat.toLowerCase().includes(folderFilter)) {
        continue;
      }
      if (!categoriesMap.has(cat)) {
        categoriesMap.set(cat, []);
      }
      categoriesMap.get(cat)!.push(f);
    }

    if (categoriesMap.size === 0 && folderFilter) {
      return {
        handled: true,
        error: `No folder matching "${arg1}". Try: formulas electronics, formulas finance, or formulas geometry.`,
      };
    }

    const lines: string[] = [
      `Formula Library (${ctx.formulas.length} formulas across ${categoriesMap.size} folders):`,
      `Type "formula <name>" to run or solve any formula with 'calc'.\n`,
    ];

    for (const [cat, list] of categoriesMap.entries()) {
      const icon =
        cat.toLowerCase() === 'electronics'
          ? '⚡'
          : cat.toLowerCase() === 'finance'
          ? '💰'
          : cat.toLowerCase() === 'geometry'
          ? '📐'
          : '📁';
      lines.push(`${icon} [${cat}] (${list.length} formulas)`);
      for (const f of list) {
        lines.push(`  • ${f.name}: ${f.rawFormula}`);
        if (f.description) lines.push(`    ↳ ${f.description}`);
      }
      lines.push('');
    }

    return {
      handled: true,
      output: lines.join('\n').trim(),
    };
  }

  // Register new formula
  if (cmd === 'formula-new' || cmd === 'formula-add' || cmd === 'new-formula') {
    if (!restArgs) {
      return {
        handled: true,
        error: 'Usage: formula-new <expression>\nExample: formula-new D=(H*2)+CL',
      };
    }

    try {
      const { leftSide, rightSide, symbols } = extractFormulaVariables(restArgs);
      if (symbols.length === 0) {
        return { handled: true, error: 'Formula must contain at least one variable.' };
      }

      ctx.startInteractivePrompt({
        type: 'formula_create_var',
        rawFormula: `${leftSide} = ${rightSide}`,
        leftSide,
        rightSide,
        varSymbols: symbols,
        currentIndex: 0,
        labels: {},
      });

      return {
        handled: true,
        output: `Registering new formula: ${leftSide} = ${rightSide}\nPlease provide context/description for each variable.\n\n${symbols[0]} = ? (Enter description, e.g. "Distance"):`,
        rawFormula: `${leftSide} = ${rightSide}`,
      };
    } catch (err: unknown) {
      return {
        handled: true,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  // Run a formula: formula <name>
  if (cmd === 'formula') {
    if (!restArgs) {
      return {
        handled: true,
        error: 'Usage: formula <formula_name>\nType "formulas" to see saved formulas, or "formula-new <expr>" to create one.',
      };
    }

    const cleanTargetName = restArgs.replace(/^["']|["']$/g, '').toLowerCase().trim();
    const formula = ctx.formulas.find(
      (f) =>
        f.name.toLowerCase() === cleanTargetName ||
        f.name.toLowerCase().includes(cleanTargetName)
    );

    if (!formula) {
      return {
        handled: true,
        error: `Formula "${cleanTargetName}" not found. Type "formulas" to view available formulas.`,
      };
    }

    // All distinct variables in formula:
    const allSymbols = formula.variables.map((v) => v.symbol);

    ctx.startInteractivePrompt({
      type: 'formula_run',
      formula,
      allVarSymbols: allSymbols,
      currentIndex: 0,
      values: {},
    });

    const lines = [
      `Formula: "${formula.name}"`,
      `Expression: ${formula.rawFormula}`,
      `Variables:`,
      ...formula.variables.map((v) => `  • ${v.symbol}: ${v.label}`),
      ``,
      `Enter value for ${formula.variables[0]?.label || formula.variables[0]?.symbol} (${formula.variables[0]?.symbol}) or type 'calc':`,
    ];

    return {
      handled: true,
      output: lines.join('\n'),
      rawFormula: formula.rawFormula,
    };
  }

  // Delete a formula
  if (cmd === 'delete-formula' || cmd === 'del-formula') {
    if (!restArgs) {
      return { handled: true, error: 'Usage: delete-formula <formula_name>' };
    }
    const cleanTarget = restArgs.replace(/^["']|["']$/g, '').toLowerCase().trim();
    ctx.setFormulas((prev) => {
      const next = prev.filter(
        (f) => f.name.toLowerCase() !== cleanTarget && f.id.toLowerCase() !== cleanTarget
      );
      db.saveFormulas(next);
      return next;
    });
    return {
      handled: true,
      output: `Formula "${cleanTarget}" deleted.`,
    };
  }

  // Clear history screen
  if (cmd === 'clear' || cmd === 'cls') {
    ctx.clearHistory();
    return {
      handled: true,
      output: 'Calculation history cleared.',
    };
  }

  // Angle modes
  if (cmd === 'deg' || cmd === 'degrees') {
    ctx.setAngleMode('deg');
    return {
      handled: true,
      output: 'Trigonometric mode set to DEGREES (deg).',
    };
  }

  if (cmd === 'rad' || cmd === 'radians') {
    ctx.setAngleMode('rad');
    return {
      handled: true,
      output: 'Trigonometric mode set to RADIANS (rad).',
    };
  }

  // FX rates status
  if (cmd === 'rates' || cmd === 'fx') {
    const state = currencyEngine.getState();
    const dt = new Date(state.lastUpdated).toLocaleString();
    const count = Object.keys(state.rates).length;
    const eur = (state.rates['EUR'] || 0.89087).toFixed(4);
    const gbp = (state.rates['GBP'] || 0.75016).toFixed(4);
    const bhd = (state.rates['BHD'] || 0.377088).toFixed(4);
    const jpy = (state.rates['JPY'] || 158.24).toFixed(2);
    const cad = (state.rates['CAD'] || 1.4074).toFixed(4);

    return {
      handled: true,
      output: `Foreign Exchange Rates:
  Status: ${state.status.toUpperCase()} (${state.source})
  Base: ${state.base}
  Currencies available: ${count}
  Last updated: ${dt}
Key Market Rates:
  • 1 USD = ${eur} EUR  (or 1 EUR = ${(1 / Number(eur)).toFixed(4)} USD)
  • 1 USD = ${gbp} GBP  (or 1 GBP = ${(1 / Number(gbp)).toFixed(4)} USD)
  • 1 USD = ${bhd} BHD  (or 1 BHD = ${(1 / Number(bhd)).toFixed(4)} USD)
  • 1 USD = ${jpy} JPY
  • 1 USD = ${cad} CAD
Click the FX indicator in the status bar or type "refresh-rates" to update.
Tip: Custom rates can be set with "set-rate <CURRENCY> <VALUE>" (e.g. "set-rate BHD 0.3771").`,
    };
  }

  // Set custom exchange rate: e.g. "rate BHD 0.3771" or "set-rate BHD = 0.3771"
  const setRateMatch = trimmed.match(/^(?:set-rate|setrate|rate)\s+([A-Za-z]{3})\s*(?:=|\s)\s*([0-9.]+)/i);
  if (setRateMatch) {
    const curCode = setRateMatch[1].toUpperCase();
    const val = parseFloat(setRateMatch[2]);
    if (!isNaN(val) && val > 0) {
      currencyEngine.setCustomRate(curCode, val);
      return {
        handled: true,
        output: `Exchange rate set for ${curCode}:
  1 USD = ${val} ${curCode}  (or 1 ${curCode} = ${(1 / val).toFixed(4)} USD)`,
      };
    }
  }

  // Refresh rates
  if (cmd === 'refresh-rates' || cmd === 'update-rates') {
    if (ctx.triggerRefreshFx) {
      ctx.triggerRefreshFx();
      return {
        handled: true,
      };
    }
    currencyEngine.refreshRates();
    return {
      handled: true,
      output: 'Triggered live exchange rates refresh from official bank APIs.',
    };
  }

  return { handled: false };
}
