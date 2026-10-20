import Decimal from 'decimal.js';
import { calcEngine, EvalContext } from './calculator';
import { AngleMode } from '../types/calculator';

export interface SolveFormulaParams {
  leftSide: string;      // e.g. "D"
  rightSide: string;     // e.g. "(H*2)+CL"
  values: Record<string, string>; // e.g. { D: "100", CL: "20" }
  targetVar: string;     // e.g. "H"
  angleMode: AngleMode;
}

export interface SolveFormulaResult {
  targetVar: string;
  result: Decimal;
  displayResult: string;
  equationUsed: string;
  steps: string[];
}

export function solveFormula(params: SolveFormulaParams): SolveFormulaResult {
  const { leftSide, rightSide, values, targetVar, angleMode } = params;
  const targetLower = targetVar.toLowerCase();
  const leftLower = leftSide.toLowerCase();

  // If target is the isolated left side variable: D = (H*2)+CL
  if (targetLower === leftLower) {
    const evalCtx: EvalContext = {
      variables: new Map(),
      angleMode,
    };

    for (const [vName, vVal] of Object.entries(values)) {
      if (vName.toLowerCase() !== targetLower) {
        try {
          const evalRes = calcEngine.execute(vVal, evalCtx);
          evalCtx.variables.set(vName.toLowerCase(), { value: new Decimal(evalRes.result), unit: evalRes.unit });
        } catch {
          evalCtx.variables.set(vName.toLowerCase(), { value: new Decimal(vVal) });
        }
      }
    }

    const execRes = calcEngine.execute(rightSide, evalCtx);
    const resultDec = new Decimal(execRes.result);

    return {
      targetVar,
      result: resultDec,
      displayResult: `${targetVar} = ${resultDec.toString()}${execRes.unit ? ' ' + execRes.unit : ''}`,
      equationUsed: `${targetVar} = ${rightSide}`,
      steps: [
        `Direct evaluation of right-hand side with provided values:`,
        `${targetVar} = ${rightSide} = ${resultDec.toString()}`
      ],
    };
  }

  // Target is inside rightSide (or leftSide if leftSide is an expression):
  // We want to solve: f(target) = rightSide - leftSide = 0
  const baseVariables = new Map<string, { value: Decimal; unit?: string }>();
  for (const [vName, vVal] of Object.entries(values)) {
    if (vName.toLowerCase() !== targetLower) {
      try {
        const evalCtx: EvalContext = { variables: new Map(baseVariables), angleMode };
        const evalRes = calcEngine.execute(vVal, evalCtx);
        baseVariables.set(vName.toLowerCase(), { value: new Decimal(evalRes.result), unit: evalRes.unit });
      } catch {
        baseVariables.set(vName.toLowerCase(), { value: new Decimal(vVal) });
      }
    }
  }

  const evaluateObjective = (testVal: Decimal): Decimal => {
    const ctx: EvalContext = {
      variables: new Map(baseVariables),
      angleMode,
    };
    ctx.variables.set(targetLower, { value: testVal });

    const rightRes = calcEngine.execute(rightSide, ctx);
    const leftRes = calcEngine.execute(leftSide, ctx);

    return new Decimal(rightRes.result).minus(new Decimal(leftRes.result));
  };

  // 1. Check if linear: f(x) = m*x + c
  const f0 = evaluateObjective(new Decimal(0));
  const f1 = evaluateObjective(new Decimal(1));
  const slope = f1.minus(f0);

  if (!slope.isZero()) {
    // If linear: root x = -f(0) / slope
    const rootLinear = f0.negated().dividedBy(slope);
    const verify = evaluateObjective(rootLinear);
    if (verify.abs().lessThan(new Decimal('1e-9'))) {
      const roundedInt = rootLinear.round();
      const cleanRoot = rootLinear.minus(roundedInt).abs().lessThan(new Decimal('1e-9'))
        ? roundedInt
        : rootLinear.toDecimalPlaces(12);
      return {
        targetVar,
        result: cleanRoot,
        displayResult: `${targetVar} = ${cleanRoot.toString()}`,
        equationUsed: `${leftSide} = ${rightSide}`,
        steps: [
          `Equation: ${leftSide} = ${rightSide}`,
          `Linear solution for ${targetVar}: ${cleanRoot.toString()}`
        ],
      };
    }
  }

  // 2. Numerical Secant / Brent-style root search
  let x0 = new Decimal(0);
  let x1 = new Decimal(1);
  let y0 = f0;
  let y1 = f1;

  for (let iter = 0; iter < 100; iter++) {
    if (y1.abs().lessThan(new Decimal('1e-12'))) {
      const roundedInt = x1.round();
      const cleanRoot = x1.minus(roundedInt).abs().lessThan(new Decimal('1e-9'))
        ? roundedInt
        : x1.toDecimalPlaces(12);
      return {
        targetVar,
        result: cleanRoot,
        displayResult: `${targetVar} = ${cleanRoot.toString()}`,
        equationUsed: `${leftSide} = ${rightSide}`,
        steps: [
          `Equation: ${leftSide} = ${rightSide}`,
          `Numerical root-finding solved for ${targetVar} = ${cleanRoot.toString()}`
        ],
      };
    }

    const denom = y1.minus(y0);
    if (denom.isZero()) {
      x1 = x1.plus(new Decimal(1));
      y1 = evaluateObjective(x1);
      continue;
    }

    const xNext = x1.minus(y1.times(x1.minus(x0)).dividedBy(denom));
    x0 = x1;
    y0 = y1;
    x1 = xNext;
    y1 = evaluateObjective(x1);
  }

  if (y1.abs().lessThan(new Decimal('1e-4'))) {
    const roundedInt = x1.round();
    const cleanRoot = x1.minus(roundedInt).abs().lessThan(new Decimal('1e-9'))
      ? roundedInt
      : x1.toDecimalPlaces(12);
    return {
      targetVar,
      result: cleanRoot,
      displayResult: `${targetVar} = ${cleanRoot.toString()}`,
      equationUsed: `${leftSide} = ${rightSide}`,
      steps: [
        `Equation: ${leftSide} = ${rightSide}`,
        `Converged numerical solution for ${targetVar} = ${cleanRoot.toString()}`
      ],
    };
  }

  throw new Error(`Could not solve equation for variable "${targetVar}". Please verify the formula and values.`);
}
