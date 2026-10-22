import Decimal from 'decimal.js';
import { CalculationEntry } from '../types/calculator';
import { unitRegistry } from '../engine/units';
import { currencyEngine } from '../engine/currency';
import { 
  KNOWN_DIMENSIONS, 
  dimensionToKey, 
  detectPhysicalContext,
  DimensionVector,
  DIMENSIONLESS
} from '../engine/dimensions';
import { getFormulaFromEntry } from './formula';

export interface CalculationLogStep {
  title: string;
  lines: string[];
  type?: 'input' | 'units' | 'dimensions' | 'eval' | 'result' | 'tip' | 'error';
}

/**
 * Explains and traces any calculation entry step-by-step.
 * Generates an inspection log showing how the engine reached the result,
 * the units and conversions involved, physical dimensions, and helpful hints.
 */
export function explainEntry(entry: CalculationEntry): CalculationLogStep[] {
  const steps: CalculationLogStep[] = [];

  // 1. Stored precomputed calculation log if available
  if (entry.calculationLog && entry.calculationLog.length > 0) {
    steps.push({
      title: 'Execution Trace',
      lines: entry.calculationLog,
      type: 'eval',
    });
    return steps;
  }

  // 2. Error handling
  if (entry.type === 'error' || entry.error) {
    steps.push({
      title: 'Input & Status',
      type: 'error',
      lines: [
        `Input expression: ${entry.rawInput}`,
        entry.resolvedInput !== entry.rawInput ? `Resolved input: ${entry.resolvedInput}` : '',
        `Status: Failed with error`,
      ].filter(Boolean),
    });
    steps.push({
      title: 'Error Details',
      type: 'error',
      lines: [entry.error || entry.result || 'An unexpected error occurred during evaluation.'],
    });
    return steps;
  }

  // 3. Formula Handling
  const formulaExpr = getFormulaFromEntry(entry);
  if (formulaExpr || entry.rawInput.toLowerCase().startsWith('formula')) {
    steps.push({
      title: 'Formula Details',
      type: 'input',
      lines: [
        `Command: ${entry.rawInput}`,
        formulaExpr ? `Formula equation: ${formulaExpr}` : '',
      ].filter(Boolean),
    });

    if (entry.conversionInfo) {
      steps.push({
        title: 'Inputs & Substitution',
        type: 'eval',
        lines: entry.conversionInfo.split('\n').filter(Boolean),
      });
    }

    steps.push({
      title: 'Result',
      type: 'result',
      lines: [`Solved Result: ${entry.displayResult || entry.result}`],
    });
    return steps;
  }

  // 4. Input & Auto-ans resolution
  const inputSteps: string[] = [`Input: ${entry.rawInput}`];
  if (entry.resolvedInput && entry.resolvedInput !== entry.rawInput) {
    inputSteps.push(`Resolved: ${entry.resolvedInput} (prepended previous result)`);
  }
  steps.push({
    title: 'Input & Expression',
    type: 'input',
    lines: inputSteps,
  });

  const expr = (entry.resolvedInput || entry.rawInput).trim();

  // 5. Unit Conversion inspection: "expr to unit" or "expr in unit"
  const convMatch = expr.match(/^(.+?)\s+(?:to|in|as)\s+([a-zA-Z_°\u03A9\u03C9\u00B5\u03BC][a-zA-Z0-9_/°]*)$/i);
  if (convMatch) {
    const fromExpr = convMatch[1].trim();
    const targetUnit = convMatch[2].trim();
    const unitSteps: string[] = [];

    // Physical unit conversion
    const targetDef = unitRegistry.resolveUnit(targetUnit);
    if (targetDef) {
      unitSteps.push(`Converting from: ${fromExpr}`);
      unitSteps.push(`Target Unit: ${targetDef.name} (${targetDef.symbol})`);
      unitSteps.push(`Target Category: ${targetDef.category}`);
      if (entry.conversionInfo) {
        unitSteps.push(entry.conversionInfo);
      }
      steps.push({
        title: 'Unit Conversion Breakdown',
        type: 'units',
        lines: unitSteps,
      });
      steps.push({
        title: 'Final Converted Value',
        type: 'result',
        lines: [`Result: ${entry.displayResult || entry.result}`],
      });
      return steps;
    }

    // Currency conversion
    if (currencyEngine.isCurrency(targetUnit)) {
      unitSteps.push(`Target Currency: ${targetUnit.toUpperCase()}`);
      if (entry.conversionInfo) {
        unitSteps.push(entry.conversionInfo);
      }
      steps.push({
        title: 'FX Currency Conversion',
        type: 'units',
        lines: unitSteps,
      });
      steps.push({
        title: 'Final Converted Value',
        type: 'result',
        lines: [`Result: ${entry.displayResult || entry.result}`],
      });
      return steps;
    }
  }

  // 6. Analyze Quantities and Units in the Expression
  // Match tokens like: 15Km/h, 52m, 15M, 200pF, 10k, 50 USD, etc.
  const quantityRegex = /([0-9]+(?:\.[0-9]+)?(?:e[+-]?[0-9]+)?)\s*([a-zA-Z_°\u03A9\u03C9\u00B5\u03BC][a-zA-Z0-9_/°]*)/g;
  const identifiedQuantities: {
    raw: string;
    num: string;
    unitStr: string;
    canonical?: string;
    name?: string;
    category?: string;
    dim?: DimensionVector;
    baseVal?: Decimal;
    baseUnitSymbol?: string;
    resolvedFromAlias?: boolean;
  }[] = [];

  let match: RegExpExecArray | null;
  while ((match = quantityRegex.exec(expr)) !== null) {
    const raw = match[0];
    const num = match[1];
    const unitStr = match[2];

    const def = unitRegistry.resolveUnit(unitStr);
    if (def) {
      const numDec = new Decimal(num);
      const baseVal = def.toBase(numDec);
      const dimInfo = KNOWN_DIMENSIONS[dimensionToKey(def.dimensions)];
      identifiedQuantities.push({
        raw,
        num,
        unitStr,
        canonical: def.canonical,
        name: def.name,
        category: def.category,
        dim: def.dimensions,
        baseVal,
        baseUnitSymbol: dimInfo ? dimInfo.symbol : def.symbol,
        resolvedFromAlias: def.symbol !== unitStr,
      });
    } else if (currencyEngine.isCurrency(unitStr)) {
      identifiedQuantities.push({
        raw,
        num,
        unitStr: unitStr.toUpperCase(),
        name: 'Currency',
        category: 'Currency',
        dim: DIMENSIONLESS,
        baseVal: new Decimal(num),
        baseUnitSymbol: unitStr.toUpperCase(),
      });
    }
  }

  if (identifiedQuantities.length > 0) {
    const qLines: string[] = [];
    for (const q of identifiedQuantities) {
      const dimKey = q.dim ? dimensionToKey(q.dim) : '';
      const dimName = q.dim ? (KNOWN_DIMENSIONS[dimKey]?.name || q.category) : '';
      
      let line = `• "${q.raw}": ${q.name || q.unitStr} (${dimName || 'Quantity'})`;
      if (q.baseVal && q.baseUnitSymbol) {
        line += ` → Base SI: ${q.baseVal.toString()} ${q.baseUnitSymbol}`;
      }
      if (q.resolvedFromAlias && q.canonical) {
        line += ` [resolved unit '${q.unitStr}' to '${q.canonical}']`;
      }
      qLines.push(line);
    }

    steps.push({
      title: 'Quantities & Units Converted to SI Base',
      type: 'units',
      lines: qLines,
    });
  }

  // 7. Operations & Dimensional Breakdown
  // Check for binary operations between 2 identified quantities (e.g. 15Km/h * 52m)
  if (identifiedQuantities.length >= 2) {
    const q1 = identifiedQuantities[0];
    const q2 = identifiedQuantities[1];

    // Detect operator between them
    let op = '*';
    if (expr.includes('/')) op = '/';
    else if (expr.includes('+')) op = '+';
    else if (expr.includes('-')) op = '-';

    const opName = op === '*' ? 'Multiplication' : op === '/' ? 'Division' : op === '+' ? 'Addition' : 'Subtraction';

    const opLines: string[] = [];
    opLines.push(`Operation: ${opName} (${op}) between ${q1.name || q1.unitStr} and ${q2.name || q2.unitStr}`);

    if (q1.dim && q2.dim) {
      if (op === '*' || op === '/') {
        const resDim: DimensionVector = op === '*'
          ? {
              L: q1.dim.L + q2.dim.L,
              M: q1.dim.M + q2.dim.M,
              T: q1.dim.T + q2.dim.T,
              I: q1.dim.I + q2.dim.I,
              Theta: q1.dim.Theta + q2.dim.Theta,
              N: q1.dim.N + q2.dim.N,
              J: q1.dim.J + q2.dim.J,
            }
          : {
              L: q1.dim.L - q2.dim.L,
              M: q1.dim.M - q2.dim.M,
              T: q1.dim.T - q2.dim.T,
              I: q1.dim.I - q2.dim.I,
              Theta: q1.dim.Theta - q2.dim.Theta,
              N: q1.dim.N - q2.dim.N,
              J: q1.dim.J - q2.dim.J,
            };

        const resDimKey = dimensionToKey(resDim);
        const knownDim = KNOWN_DIMENSIONS[resDimKey];

        // Format dimension formula: e.g. [L^2 * T^-1]
        const dimTerms: string[] = [];
        if (resDim.L !== 0) dimTerms.push(resDim.L === 1 ? 'm' : `m^${resDim.L}`);
        if (resDim.M !== 0) dimTerms.push(resDim.M === 1 ? 'kg' : `kg^${resDim.M}`);
        if (resDim.T !== 0) dimTerms.push(resDim.T === 1 ? 's' : `s^${resDim.T}`);
        if (resDim.I !== 0) dimTerms.push(resDim.I === 1 ? 'A' : `A^${resDim.I}`);
        const derivedUnit = dimTerms.length > 0 ? dimTerms.join(' · ') : 'dimensionless';

        opLines.push(`Dimension: (${dimensionToKey(q1.dim)}) ${op} (${dimensionToKey(q2.dim)}) = ${resDimKey}`);
        if (knownDim) {
          opLines.push(`Physical Quantity: ${knownDim.name} (${knownDim.symbol})`);
        } else {
          opLines.push(`Derived SI Unit: ${derivedUnit} (${formatDerivedUnitName(resDim)})`);
        }

        const context = detectPhysicalContext(op, q1.dim, q2.dim, resDim);
        if (context) {
          opLines.push(`Physical Formula: ${context}`);
        }
      } else if (op === '+' || op === '-') {
        opLines.push(`Dimensional rule: Addition and subtraction require identical physical dimensions.`);
      }
    }

    if (q1.baseVal && q2.baseVal) {
      let calcVal: Decimal;
      if (op === '*') calcVal = q1.baseVal.times(q2.baseVal);
      else if (op === '/') calcVal = q2.baseVal.isZero() ? new Decimal(0) : q1.baseVal.dividedBy(q2.baseVal);
      else if (op === '+') calcVal = q1.baseVal.plus(q2.baseVal);
      else calcVal = q1.baseVal.minus(q2.baseVal);

      opLines.push(`Calculation in Base SI: ${q1.baseVal.toString()} ${op} ${q2.baseVal.toString()} = ${calcVal.toString()}`);
    }

    steps.push({
      title: 'Operations & Dimensional Analysis',
      type: 'dimensions',
      lines: opLines,
    });
  }

  // 8. Result interpretation
  const resLines: string[] = [`Magnitude: ${entry.result}`];
  if (entry.unit) {
    resLines.push(`Attached Unit: ${entry.unit}`);
  }
  if (entry.displayResult && entry.displayResult !== entry.result) {
    resLines.push(`Display: ${entry.displayResult}`);
  }
  if (entry.conversionInfo) {
    resLines.push(`Context: ${entry.conversionInfo}`);
  }

  // If no unit was displayed on dimensional result, explain why:
  if (!entry.unit && identifiedQuantities.length >= 2) {
    resLines.push(
      `Note: The result has derived dimensions in SI base units. Because this compound dimension does not have a single standard SI symbol (like V or W), the numerical value is displayed in base SI units.`
    );
  }

  steps.push({
    title: 'Final Result',
    type: 'result',
    lines: resLines,
  });

  // 9. Intelligent User Tips for Common Confusions
  // If user multiplied Speed * Length (like 15Km/h * 52m or 15Km/h * 15M):
  if (
    identifiedQuantities.some((q) => q.category === 'speed') &&
    identifiedQuantities.some((q) => q.category === 'length')
  ) {
    steps.push({
      title: 'Notice & Tip: Speed × Length vs Speed × Time',
      type: 'tip',
      lines: [
        `You multiplied Speed by Length ('m' = meter), producing m²/s (areal velocity / viscosity).`,
        `If you meant Speed × Time = Distance (minutes):`,
        `  • Use unit 'min' for minutes (e.g. 15Km/h * 52min → 13 km).`,
        `  • In standard scientific notation, 'm' denotes meters, while 'min' denotes minutes.`,
      ],
    });
  }

  return steps;
}

function formatDerivedUnitName(d: DimensionVector): string {
  if (d.L === 2 && d.T === -1 && d.M === 0) return 'm²/s: Areal Velocity / Kinematic Viscosity';
  if (d.L === 1 && d.T === -2 && d.M === 0) return 'm/s²: Acceleration';
  if (d.L === 1 && d.T === -1 && d.M === 0) return 'm/s: Speed / Velocity';
  if (d.L === 2 && d.M === 0 && d.T === 0) return 'm²: Area';
  if (d.L === 3 && d.M === 0 && d.T === 0) return 'm³: Volume';
  return 'Derived compound dimension';
}
