import { CalculationEntry, FormulaDefinition } from '../types/calculator';
import { BUILTIN_FORMULA_LIBRARY } from '../engine/formulaLibrary';

/**
 * Extracts the clean formula expression (e.g. "V = I * R") from any calculation/formula history entry,
 * stripping out all explanatory and interactive wizard text (e.g. "Loaded formula:", "Variables:", "Enter value for...").
 */
export function getFormulaFromEntry(
  entry: CalculationEntry,
  formulas?: FormulaDefinition[]
): string | null {
  // 1. Explicitly stored rawFormula on entry
  if (entry.rawFormula && entry.rawFormula.trim()) {
    return entry.rawFormula.trim();
  }

  const rawInput = entry.rawInput ? entry.rawInput.trim() : '';
  const formulaCmdMatch = rawInput.match(/^formula\s+(.+)$/i);
  const formulaNewMatch = rawInput.match(/^formula-new\s+(.+)$/i);

  // 2. Direct formula creation command: "formula-new D=(H*2)+CL"
  if (formulaNewMatch) {
    const expr = formulaNewMatch[1].trim();
    if (expr.includes('=')) return expr;
  }

  // 3. Display result containing formula in brackets:
  // e.g. "Formula: Ohm's Law [V = I * R]" or "Saved to [Electronics]: "Ohm's Law" [V = I * R]"
  if (entry.displayResult) {
    const bracketMatch = entry.displayResult.match(/\[([^\]]+=[^\]]+)\]/);
    if (bracketMatch) {
      return bracketMatch[1].trim();
    }
  }

  // 4. Result text containing "Expression: <formula>" or "[<formula>]"
  if (entry.result) {
    const exprLineMatch = entry.result.match(/Expression:\s*([^\r\n]+)/i);
    if (exprLineMatch && exprLineMatch[1].includes('=')) {
      return exprLineMatch[1].trim();
    }

    const bracketMatch = entry.result.match(/(?:Loaded formula|Formula)[^[]*\[([^\]]+=[^\]]+)\]/i);
    if (bracketMatch) {
      return bracketMatch[1].trim();
    }
  }

  // 5. Resolved input containing formula or solve target:
  // e.g. "V = I * R -> solve(V)" or "V = I * R"
  if (entry.resolvedInput && entry.resolvedInput.includes('=')) {
    const solveMatch = entry.resolvedInput.match(/^([^->\r\n]+=[^->\r\n]+)\s*->\s*solve\(/i);
    if (solveMatch) {
      return solveMatch[1].trim();
    }
    if (formulaCmdMatch && !entry.resolvedInput.toLowerCase().startsWith('formula')) {
      return entry.resolvedInput.trim();
    }
  }

  // 6. Multi-line conversionInfo from solved formulas:
  // line 1: Formula: "Ohm's Law" Inputs: ...
  // line 2: V = I * R
  if (entry.conversionInfo && formulaCmdMatch) {
    const lines = entry.conversionInfo.split('\n').map((l) => l.trim());
    for (const line of lines) {
      if (
        line.includes('=') &&
        !line.startsWith('Formula:') &&
        !line.startsWith('Inputs:') &&
        !line.startsWith('Rate:')
      ) {
        return line;
      }
    }
  }

  // 7. Lookup formula by name from formula library (e.g. for "formula Ohm's Law")
  if (formulaCmdMatch) {
    const targetName = formulaCmdMatch[1]
      .replace(/\[.*?\]/g, '')
      .replace(/^["']|["']$/g, '')
      .trim()
      .toLowerCase();
    const list = formulas && formulas.length > 0 ? formulas : BUILTIN_FORMULA_LIBRARY;
    const found = list.find(
      (f) =>
        f.name.toLowerCase() === targetName ||
        f.id.toLowerCase() === targetName ||
        targetName.includes(f.name.toLowerCase())
    );
    if (found) {
      return found.rawFormula.trim();
    }
  }

  return null;
}
