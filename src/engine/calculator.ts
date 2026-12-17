import Decimal from 'decimal.js';
import { AngleMode, CalculationType } from '../types/calculator';
import { unitRegistry } from './units';
import { currencyEngine } from './currency';
import {
  DimensionVector,
  DIMENSIONLESS,
  areDimensionsEqual,
  isDimensionless,
  multiplyDimensions,
  divideDimensions,
  powerDimensions,
  dimensionToKey,
  KNOWN_DIMENSIONS,
  formatWithBestSIPrefix,
  detectPhysicalContext,
} from './dimensions';

// Configure Decimal precision
Decimal.set({ precision: 64, rounding: Decimal.ROUND_HALF_UP });

export interface EvalQuantity {
  value: Decimal;              // Magnitude in base SI units (or scalar for dimensionless)
  dimensions: DimensionVector; // SI Base dimensions
  unit?: string;               // Original or explicit unit
  preferredUnit?: string;      // Formatting hint (e.g. 'h' or 'Wh' for energy)
  contextDescription?: string; // Physical formula / context (e.g. 'Electric charge (Q = C × V)')
  originalValue?: Decimal;     // Original unscaled magnitude if a single unit was attached
}

export interface EvalContext {
  ans?: Decimal;
  ansQuantity?: EvalQuantity;
  variables: Map<string, { value: Decimal; unit?: string }>;
  constants?: Map<string, { value: Decimal; unit?: string }>;
  angleMode: AngleMode;
  decimalPlaces?: number;
  engineering?: boolean;
}

export type TokenType =
  | 'NUMBER'
  | 'IDENT'
  | 'OPERATOR'
  | 'PERCENT'
  | 'LPAREN'
  | 'RPAREN'
  | 'COMMA'
  | 'ASSIGN'
  | 'CONVERT_KEYWORD' // 'to', 'in', 'as'
  | 'EOF';

export interface Token {
  type: TokenType;
  value: string;
  pos: number;
}

export interface ParseResult {
  kind: 'math' | 'assignment' | 'constant_assignment' | 'conversion';
  targetVar?: string;
  ast: ASTNode;
  targetUnitOrCurrency?: string;
}

export type ASTNode =
  | { type: 'Number'; value: Decimal }
  | { type: 'Variable'; name: string }
  | { type: 'Binary'; op: string; left: ASTNode; right: ASTNode }
  | { type: 'Unary'; op: string; argument: ASTNode }
  | { type: 'Percent'; argument: ASTNode }
  | { type: 'PercentOf'; percent: ASTNode; base: ASTNode }
  | { type: 'FunctionCall'; name: string; args: ASTNode[] }
  | { type: 'Quantity'; value: ASTNode; unit: string };

export interface CalculationResult {
  resolvedInput: string;
  result: string;
  displayResult: string;
  numericResult?: number;
  type: CalculationType;
  unit?: string;
  targetUnit?: string;
  conversionInfo?: string;
  isConstant?: boolean;
  assignedConst?: string;
  assignedVar?: string;
  calculationLog?: string[];
}

export class CalculationEngine {
  private mathFunctionsAndConstants = new Set([
    'ans', 'pi', 'e',
    'sqrt', 'abs', 'round', 'floor', 'ceil',
    'sin', 'cos', 'tan', 'asin', 'acos', 'atan',
    'log', 'ln', 'exp', 'factorial', 'min', 'max', 'sum', 'avg'
  ]);
  private lowercaseKeywords = new Set(['to', 'in', 'as', 'of', 'const']);

  public isReservedIdentifier(name: string): boolean {
    const lower = name.toLowerCase();
    if (this.mathFunctionsAndConstants.has(lower)) return true;
    if (this.lowercaseKeywords.has(name) && name === lower) return true;
    return false;
  }

  public tokenize(input: string): Token[] {
    const tokens: Token[] = [];
    let i = 0;
    const len = input.length;

    while (i < len) {
      const char = input[i];

      // Skip whitespace
      if (/\s/.test(char)) {
        i++;
        continue;
      }

      // Check numbers (including scientific notation 1e-5 or decimal 12.34)
      if (/[0-9]/.test(char) || (char === '.' && i + 1 < len && /[0-9]/.test(input[i + 1]))) {
        const start = i;
        let hasDot = false;
        let hasExp = false;

        while (i < len) {
          const c = input[i];
          if (c === '.') {
            if (hasDot || hasExp) break;
            hasDot = true;
            i++;
          } else if (c === 'e' || c === 'E') {
            if (hasExp) break;
            // Look ahead for exponent sign or digit
            if (i + 1 < len && (/[0-9]/.test(input[i + 1]) || input[i + 1] === '+' || input[i + 1] === '-')) {
              hasExp = true;
              i++;
              if (input[i] === '+' || input[i] === '-') i++;
            } else {
              break;
            }
          } else if (/[0-9]/.test(c)) {
            i++;
          } else {
            break;
          }
        }
        tokens.push({ type: 'NUMBER', value: input.slice(start, i), pos: start });
        continue;
      }

      // Superscript exponents: ² (squared) and ³ (cubed)
      if (char === '²') {
        tokens.push({ type: 'OPERATOR', value: '^', pos: i });
        tokens.push({ type: 'NUMBER', value: '2', pos: i });
        i++;
        continue;
      }
      if (char === '³') {
        tokens.push({ type: 'OPERATOR', value: '^', pos: i });
        tokens.push({ type: 'NUMBER', value: '3', pos: i });
        i++;
        continue;
      }

      // Unicode multiplication and division symbols
      if (char === '×' || char === '·') {
        tokens.push({ type: 'OPERATOR', value: '*', pos: i });
        i++;
        continue;
      }
      if (char === '÷') {
        tokens.push({ type: 'OPERATOR', value: '/', pos: i });
        i++;
        continue;
      }

      // Identifiers / words / units (supporting unicode Greek Ω, ω, µ, μ, etc.)
      if (/[a-zA-Z_°\u03A9\u03C9\u00B5\u03BC]/.test(char)) {
        const start = i;
        while (i < len && /[a-zA-Z0-9_°\u03A9\u03C9\u00B5\u03BC/]/.test(input[i])) {
          // Special check for unit symbols like m/s or km/h or ft/s
          if (input[i] === '/' && i + 1 < len && /[a-zA-Z]/.test(input[i + 1])) {
            i++;
            continue;
          }
          if (input[i] === '/') break;
          i++;
        }
        const word = input.slice(start, i);

        // Only strictly lowercase 'to', 'in', 'as' can be conversion keywords,
        // and only when preceded by an operand (not an operator or opening paren)
        if (word === 'to' || word === 'in' || word === 'as') {
          const prevTok = tokens.length > 0 ? tokens[tokens.length - 1] : null;
          const prevIsOperatorOrParen = prevTok && (
            prevTok.type === 'OPERATOR' || 
            prevTok.type === 'LPAREN' || 
            prevTok.type === 'ASSIGN' || 
            prevTok.type === 'COMMA'
          );
          if (!prevIsOperatorOrParen) {
            tokens.push({ type: 'CONVERT_KEYWORD', value: word, pos: start });
          } else {
            tokens.push({ type: 'IDENT', value: word, pos: start });
          }
        } else if (word === 'of') {
          tokens.push({ type: 'OPERATOR', value: 'of', pos: start });
        } else {
          tokens.push({ type: 'IDENT', value: word, pos: start });
        }
        continue;
      }

      // Single character tokens
      if (char === '=') {
        tokens.push({ type: 'ASSIGN', value: '=', pos: i });
        i++;
        continue;
      }

      if (char === '%') {
        tokens.push({ type: 'PERCENT', value: '%', pos: i });
        i++;
        continue;
      }

      if (char === '(') {
        tokens.push({ type: 'LPAREN', value: '(', pos: i });
        i++;
        continue;
      }

      if (char === ')') {
        tokens.push({ type: 'RPAREN', value: ')', pos: i });
        i++;
        continue;
      }

      if (char === ',') {
        tokens.push({ type: 'COMMA', value: ',', pos: i });
        i++;
        continue;
      }

      if ('+-*/^'.includes(char)) {
        tokens.push({ type: 'OPERATOR', value: char, pos: i });
        i++;
        continue;
      }

      throw new Error(`Unexpected character "${char}" at position ${i + 1}`);
    }

    tokens.push({ type: 'EOF', value: '', pos: i });
    return tokens;
  }

  // Pre-process input for automatic ans prepending
  public preprocessInput(rawInput: string, hasAns: boolean): { processed: string; wasPrepended: boolean } {
    const trimmed = rawInput.trim();
    if (!trimmed) return { processed: rawInput, wasPrepended: false };

    const firstChar = trimmed[0];
    const isBinaryOp = ['+', '*', '/', '^', '×', '·', '÷'].includes(firstChar);
    const isLeadingMinus = firstChar === '-';

    if (hasAns && (isBinaryOp || isLeadingMinus)) {
      return {
        processed: `ans ${trimmed}`,
        wasPrepended: true,
      };
    }

    return { processed: rawInput, wasPrepended: false };
  }

  public parse(tokens: Token[]): ParseResult {
    let index = 0;

    const peek = (): Token => tokens[index] || { type: 'EOF', value: '', pos: -1 };
    const consume = (expectedType?: TokenType, expectedValue?: string): Token => {
      const tok = peek();
      if (expectedType && tok.type !== expectedType) {
        throw new Error(`Expected token type ${expectedType} but found ${tok.type} ("${tok.value}") at position ${tok.pos + 1}`);
      }
      if (expectedValue && tok.value.toLowerCase() !== expectedValue.toLowerCase()) {
        throw new Error(`Expected "${expectedValue}" but found "${tok.value}" at position ${tok.pos + 1}`);
      }
      index++;
      return tok;
    };

    // Check for constant assignment: `const IDENT = expr`
    if (
      tokens.length >= 3 &&
      tokens[0].type === 'IDENT' &&
      tokens[0].value.toLowerCase() === 'const' &&
      tokens[1].type === 'IDENT' &&
      tokens[2].type === 'ASSIGN'
    ) {
      const constName = tokens[1].value;
      if (this.isReservedIdentifier(constName)) {
        throw new Error(`Cannot assign to reserved identifier "${constName}"`);
      }
      if (/^[0-9]/.test(constName)) {
        throw new Error(`Constant name "${constName}" cannot begin with a digit`);
      }
      index = 3; // skip const, IDENT, and ASSIGN
      const exprAst = this.parseExpression(peek, consume);

      let targetUnitOrCurrency: string | undefined;
      if (peek().type === 'CONVERT_KEYWORD') {
        consume('CONVERT_KEYWORD');
        const unitTok = consume('IDENT');
        targetUnitOrCurrency = unitTok.value;
      }

      if (peek().type !== 'EOF') {
        throw new Error(`Unexpected token "${peek().value}" after constant definition at position ${peek().pos + 1}`);
      }

      return {
        kind: 'constant_assignment',
        targetVar: constName,
        ast: exprAst,
        targetUnitOrCurrency,
      };
    }

    // Check for variable assignment: `IDENT = expr`
    if (tokens.length >= 2 && tokens[0].type === 'IDENT' && tokens[1].type === 'ASSIGN') {
      const varName = tokens[0].value;
      if (this.isReservedIdentifier(varName)) {
        throw new Error(`Cannot assign to reserved identifier "${varName}"`);
      }
      if (/^[0-9]/.test(varName)) {
        throw new Error(`Variable name "${varName}" cannot begin with a digit`);
      }
      index = 2; // skip IDENT and ASSIGN
      const exprAst = this.parseExpression(peek, consume);

      // Check if assignment has unit or conversion
      let targetUnitOrCurrency: string | undefined;
      if (peek().type === 'CONVERT_KEYWORD') {
        consume('CONVERT_KEYWORD');
        const unitTok = consume('IDENT');
        targetUnitOrCurrency = unitTok.value;
      }

      if (peek().type !== 'EOF') {
        throw new Error(`Unexpected token "${peek().value}" after assignment expression at position ${peek().pos + 1}`);
      }

      return {
        kind: 'assignment',
        targetVar: varName,
        ast: exprAst,
        targetUnitOrCurrency,
      };
    }

    // Standard expression
    const exprAst = this.parseExpression(peek, consume);

    // Check if trailing conversion keyword: `to <unit/currency>` or `in <unit/currency>`
    if (peek().type === 'CONVERT_KEYWORD') {
      consume('CONVERT_KEYWORD');
      const unitTok = consume('IDENT');
      const target = unitTok.value;
      if (peek().type !== 'EOF') {
        throw new Error(`Unexpected token "${peek().value}" at end of conversion at position ${peek().pos + 1}`);
      }
      return {
        kind: 'conversion',
        ast: exprAst,
        targetUnitOrCurrency: target,
      };
    }

    if (peek().type !== 'EOF') {
      throw new Error(`Unexpected token "${peek().value}" at position ${peek().pos + 1}`);
    }

    return {
      kind: 'math',
      ast: exprAst,
    };
  }

  // Recursive descent parser
  private parseExpression(peek: () => Token, consume: (t?: TokenType, v?: string) => Token): ASTNode {
    return this.parseAdditive(peek, consume);
  }

  private parseAdditive(peek: () => Token, consume: (t?: TokenType, v?: string) => Token): ASTNode {
    let left = this.parseMultiplicative(peek, consume);

    while (peek().type === 'OPERATOR' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = this.parseMultiplicative(peek, consume);
      left = { type: 'Binary', op, left, right };
    }

    return left;
  }

  private parseMultiplicative(peek: () => Token, consume: (t?: TokenType, v?: string) => Token): ASTNode {
    let left = this.parseUnary(peek, consume);

    while (
      peek().type === 'OPERATOR' &&
      (peek().value === '*' || peek().value === '/' || peek().value === 'of')
    ) {
      const op = consume().value;
      const right = this.parseUnary(peek, consume);
      if (op === 'of') {
        left = { type: 'PercentOf', percent: left, base: right };
      } else {
        left = { type: 'Binary', op, left, right };
      }
    }

    return left;
  }

  // '^' binds tighter than unary minus: -2^2 = -(2^2) = -4.
  // The exponent goes back through parseUnary so 2^-1 and 2^3^2 (right-assoc) work.
  private parsePower(peek: () => Token, consume: (t?: TokenType, v?: string) => Token): ASTNode {
    const left = this.parsePostfix(peek, consume);

    if (peek().type === 'OPERATOR' && peek().value === '^') {
      consume();
      const right = this.parseUnary(peek, consume); // right-associative
      return { type: 'Binary', op: '^', left, right };
    }

    return left;
  }

  private parseUnary(peek: () => Token, consume: (t?: TokenType, v?: string) => Token): ASTNode {
    const tok = peek();
    if (tok.type === 'OPERATOR' && (tok.value === '+' || tok.value === '-')) {
      consume();
      const arg = this.parseUnary(peek, consume);
      return { type: 'Unary', op: tok.value, argument: arg };
    }

    return this.parsePower(peek, consume);
  }

  private parsePostfix(peek: () => Token, consume: (t?: TokenType, v?: string) => Token): ASTNode {
    let node = this.parsePrimary(peek, consume);

    while (true) {
      const tok = peek();
      if (tok.type === 'PERCENT') {
        consume();
        node = { type: 'Percent', argument: node };
      } else if (tok.type === 'IDENT' && (unitRegistry.isUnit(tok.value) || currencyEngine.isCurrency(tok.value))) {
        // e.g. "200 pF", "10 kΩ", "18 V", "100 km", "50 USD"
        consume();
        node = { type: 'Quantity', value: node, unit: tok.value };
      } else {
        break;
      }
    }

    return node;
  }

  private parsePrimary(peek: () => Token, consume: (t?: TokenType, v?: string) => Token): ASTNode {
    const tok = peek();

    if (tok.type === 'NUMBER') {
      consume();
      return { type: 'Number', value: new Decimal(tok.value) };
    }

    if (tok.type === 'LPAREN') {
      consume();
      const inner = this.parseExpression(peek, consume);
      consume('RPAREN');
      return inner;
    }

    if (tok.type === 'IDENT') {
      const name = tok.value;
      consume();

      // Function call: IDENT(...)
      if (peek().type === 'LPAREN') {
        consume('LPAREN');
        const args: ASTNode[] = [];
        if (peek().type !== 'RPAREN') {
          while (true) {
            args.push(this.parseExpression(peek, consume));
            if (peek().type === 'COMMA') {
              consume('COMMA');
            } else {
              break;
            }
          }
        }
        consume('RPAREN');
        return { type: 'FunctionCall', name: name.toLowerCase(), args };
      }

      // Constants
      const lower = name.toLowerCase();
      if (lower === 'pi') {
        return { type: 'Number', value: Decimal.acos(-1) };
      }
      if (lower === 'e') {
        return { type: 'Number', value: new Decimal('2.7182818284590452353602874713526624977572470936999595749669676277') };
      }

      return { type: 'Variable', name };
    }

    throw new Error(`Unexpected token "${tok.value}" at position ${tok.pos + 1}`);
  }

  // Dimension-Aware Evaluator
  public evaluate(ast: ASTNode, ctx: EvalContext): EvalQuantity {
    switch (ast.type) {
      case 'Number':
        return {
          value: ast.value,
          dimensions: DIMENSIONLESS,
          originalValue: ast.value,
        };

      case 'Variable': {
        const lower = ast.name.toLowerCase();
        if (lower === 'ans') {
          if (ctx.ansQuantity) return ctx.ansQuantity;
          if (!ctx.ans) throw new Error('Previous result (ans) is not available');
          return { value: ctx.ans, dimensions: DIMENSIONLESS, originalValue: ctx.ans };
        }

        // Check user constants
        const constFound = ctx.constants?.get(lower);
        if (constFound) {
          if (constFound.unit && unitRegistry.isUnit(constFound.unit)) {
            const def = unitRegistry.resolveUnit(constFound.unit)!;
            const baseVal = def.toBase(constFound.value);
            return {
              value: baseVal,
              dimensions: def.dimensions,
              unit: constFound.unit,
              preferredUnit: constFound.unit,
              originalValue: constFound.value,
            };
          }
          return {
            value: constFound.value,
            dimensions: DIMENSIONLESS,
            unit: constFound.unit,
            originalValue: constFound.value,
          };
        }

        // Check user variables
        const varFound = ctx.variables.get(lower);
        if (varFound) {
          if (varFound.unit && unitRegistry.isUnit(varFound.unit)) {
            const def = unitRegistry.resolveUnit(varFound.unit)!;
            const baseVal = def.toBase(varFound.value);
            return {
              value: baseVal,
              dimensions: def.dimensions,
              unit: varFound.unit,
              preferredUnit: varFound.unit,
              originalValue: varFound.value,
            };
          }
          return {
            value: varFound.value,
            dimensions: DIMENSIONLESS,
            unit: varFound.unit,
            originalValue: varFound.value,
          };
        }

        // Standalone unit support (e.g. V² / Ω or V * A where V or Ω are written without numbers)
        if (unitRegistry.isUnit(ast.name)) {
          const def = unitRegistry.resolveUnit(ast.name)!;
          const one = new Decimal(1);
          return {
            value: def.toBase(one),
            dimensions: def.dimensions,
            unit: def.canonical,
            preferredUnit: def.canonical,
            originalValue: one,
          };
        }

        throw new Error(`Undefined variable or constant: "${ast.name}"`);
      }

      case 'Unary': {
        const res = this.evaluate(ast.argument, ctx);
        if (ast.op === '-') {
          return {
            ...res,
            value: res.value.negated(),
            originalValue: res.originalValue ? res.originalValue.negated() : undefined,
          };
        }
        return res;
      }

      case 'Percent': {
        const res = this.evaluate(ast.argument, ctx);
        return {
          ...res,
          value: res.value.dividedBy(100),
          originalValue: res.originalValue ? res.originalValue.dividedBy(100) : undefined,
        };
      }

      case 'PercentOf': {
        const pRes = this.evaluate(ast.percent, ctx);
        const bRes = this.evaluate(ast.base, ctx);
        return {
          ...bRes,
          value: pRes.value.times(bRes.value),
        };
      }

      case 'Quantity': {
        const inner = this.evaluate(ast.value, ctx);

        // Check currency
        if (currencyEngine.isCurrency(ast.unit)) {
          return {
            value: inner.value,
            dimensions: DIMENSIONLESS,
            unit: ast.unit.toUpperCase(),
            originalValue: inner.value,
          };
        }

        // Check physical unit
        const def = unitRegistry.resolveUnit(ast.unit);
        if (def) {
          const baseVal = def.toBase(inner.value);
          return {
            value: baseVal,
            dimensions: def.dimensions,
            unit: def.canonical,
            preferredUnit: def.canonical,
            originalValue: inner.value,
          };
        }

        throw new Error(`Unrecognized unit "${ast.unit}"`);
      }

      case 'Binary': {
        const left = this.evaluate(ast.left, ctx);
        const right = this.evaluate(ast.right, ctx);

        // Currency arithmetic
        if (
          left.unit &&
          right.unit &&
          currencyEngine.isCurrency(left.unit) &&
          currencyEngine.isCurrency(right.unit)
        ) {
          if (ast.op === '+' || ast.op === '-') {
            const conv = currencyEngine.convert(right.value, right.unit, left.unit);
            const val = ast.op === '+' ? left.value.plus(conv.result) : left.value.minus(conv.result);
            return { value: val, dimensions: DIMENSIONLESS, unit: left.unit, originalValue: val };
          }
          if (ast.op === '/') {
            const conv = currencyEngine.convert(right.value, right.unit, left.unit);
            const val = left.value.dividedBy(conv.result);
            return { value: val, dimensions: DIMENSIONLESS, originalValue: val };
          }
        }

        switch (ast.op) {
          case '+':
          case '-': {
            // Dimensional validation
            if (!isDimensionless(left.dimensions) || !isDimensionless(right.dimensions)) {
              if (!areDimensionsEqual(left.dimensions, right.dimensions)) {
                const leftDimInfo =
                  KNOWN_DIMENSIONS[dimensionToKey(left.dimensions)]?.name ||
                  `dimension (${dimensionToKey(left.dimensions)})`;
                const rightDimInfo =
                  KNOWN_DIMENSIONS[dimensionToKey(right.dimensions)]?.name ||
                  `dimension (${dimensionToKey(right.dimensions)})`;
                throw new Error(
                  `Cannot ${ast.op === '+' ? 'add' : 'subtract'} quantities with different dimensions (${leftDimInfo} vs ${rightDimInfo})`
                );
              }
            }

            const val = ast.op === '+' ? left.value.plus(right.value) : left.value.minus(right.value);
            return {
              value: val,
              dimensions: left.dimensions,
              preferredUnit: left.preferredUnit || right.preferredUnit,
            };
          }

          case '*': {
            const val = left.value.times(right.value);
            const dims = multiplyDimensions(left.dimensions, right.dimensions);

            // Determine preferred unit hint
            let preferred = left.preferredUnit || right.preferredUnit;
            if (
              left.preferredUnit === 'h' ||
              right.preferredUnit === 'h' ||
              left.unit === 'h' ||
              right.unit === 'h' ||
              left.unit === 'Wh' ||
              right.unit === 'Wh'
            ) {
              preferred = 'Wh';
            }

            const context = detectPhysicalContext('*', left.dimensions, right.dimensions, dims);

            return {
              value: val,
              dimensions: dims,
              preferredUnit: preferred,
              contextDescription: context,
            };
          }

          case '/': {
            if (right.value.isZero()) {
              throw new Error('Division by zero');
            }
            const val = left.value.dividedBy(right.value);
            const dims = divideDimensions(left.dimensions, right.dimensions);

            const context = detectPhysicalContext('/', left.dimensions, right.dimensions, dims);

            return {
              value: val,
              dimensions: dims,
              preferredUnit: left.preferredUnit,
              contextDescription: context,
            };
          }

          case '^': {
            if (!isDimensionless(right.dimensions)) {
              throw new Error('Exponent must be a dimensionless number');
            }
            const expNum = right.value.toNumber();
            const val = left.value.pow(right.value);
            const dims = powerDimensions(left.dimensions, expNum);
            return {
              value: val,
              dimensions: dims,
            };
          }

          default:
            throw new Error(`Unknown operator "${ast.op}"`);
        }
      }

      case 'FunctionCall':
        return {
          value: this.evaluateFunction(ast.name, ast.args, ctx),
          dimensions: DIMENSIONLESS,
        };

      default:
        throw new Error('Unrecognized AST node');
    }
  }

  private evaluateFunction(name: string, args: ASTNode[], ctx: EvalContext): Decimal {
    const fn = name.toLowerCase();

    if (['sqrt', 'abs', 'floor', 'ceil', 'exp', 'factorial', 'log', 'ln'].includes(fn)) {
      if (args.length !== 1) throw new Error(`Function ${fn}() expects exactly 1 argument, got ${args.length}`);
    }

    const evalArg = (idx: number) => this.evaluate(args[idx], ctx).value;

    switch (fn) {
      case 'sqrt': {
        const x = evalArg(0);
        if (x.isNegative()) throw new Error('Square root of a negative number');
        return x.sqrt();
      }
      case 'abs':
        return evalArg(0).abs();
      case 'floor':
        return evalArg(0).floor();
      case 'ceil':
        return evalArg(0).ceil();
      case 'round': {
        if (args.length < 1 || args.length > 2) throw new Error('Function round() expects 1 or 2 arguments: round(val, [decimals])');
        const val = evalArg(0);
        const decimals = args.length === 2 ? evalArg(1).toNumber() : 0;
        if (decimals < 0 || !Number.isInteger(decimals)) throw new Error('Decimal places for round() must be a non-negative integer');
        return val.toDecimalPlaces(decimals);
      }
      case 'sin': {
        let x = evalArg(0);
        if (ctx.angleMode === 'deg') {
          x = x.times(Decimal.acos(-1)).dividedBy(180);
        }
        return x.sin();
      }
      case 'cos': {
        let x = evalArg(0);
        if (ctx.angleMode === 'deg') {
          x = x.times(Decimal.acos(-1)).dividedBy(180);
        }
        return x.cos();
      }
      case 'tan': {
        let x = evalArg(0);
        if (ctx.angleMode === 'deg') {
          x = x.times(Decimal.acos(-1)).dividedBy(180);
        }
        return x.tan();
      }
      case 'asin': {
        const x = evalArg(0);
        if (x.lessThan(-1) || x.greaterThan(1)) throw new Error('Domain error: asin argument must be between -1 and 1');
        let res = x.asin();
        if (ctx.angleMode === 'deg') {
          res = res.times(180).dividedBy(Decimal.acos(-1));
        }
        return res;
      }
      case 'acos': {
        const x = evalArg(0);
        if (x.lessThan(-1) || x.greaterThan(1)) throw new Error('Domain error: acos argument must be between -1 and 1');
        let res = x.acos();
        if (ctx.angleMode === 'deg') {
          res = res.times(180).dividedBy(Decimal.acos(-1));
        }
        return res;
      }
      case 'atan': {
        const x = evalArg(0);
        let res = x.atan();
        if (ctx.angleMode === 'deg') {
          res = res.times(180).dividedBy(Decimal.acos(-1));
        }
        return res;
      }
      case 'log': {
        const x = evalArg(0);
        if (x.isNegative() || x.isZero()) throw new Error('Logarithm of non-positive number');
        return x.log();
      }
      case 'ln': {
        const x = evalArg(0);
        if (x.isNegative() || x.isZero()) throw new Error('Natural logarithm of non-positive number');
        return x.ln();
      }
      case 'exp':
        return evalArg(0).exp();
      case 'factorial': {
        const x = evalArg(0);
        if (!x.isInteger() || x.isNegative()) throw new Error('Factorial requires a non-negative integer');
        const n = x.toNumber();
        if (n > 1000) throw new Error('Factorial argument too large');
        let fact = new Decimal(1);
        for (let j = 2; j <= n; j++) {
          fact = fact.times(j);
        }
        return fact;
      }
      case 'min': {
        if (args.length === 0) throw new Error('min() requires at least 1 argument');
        let minVal = evalArg(0);
        for (let j = 1; j < args.length; j++) {
          const v = evalArg(j);
          if (v.lessThan(minVal)) minVal = v;
        }
        return minVal;
      }
      case 'max': {
        if (args.length === 0) throw new Error('max() requires at least 1 argument');
        let maxVal = evalArg(0);
        for (let j = 1; j < args.length; j++) {
          const v = evalArg(j);
          if (v.greaterThan(maxVal)) maxVal = v;
        }
        return maxVal;
      }
      case 'sum': {
        if (args.length === 0) throw new Error('sum() requires at least 1 argument');
        let sumVal = new Decimal(0);
        for (let j = 0; j < args.length; j++) {
          sumVal = sumVal.plus(evalArg(j));
        }
        return sumVal;
      }
      case 'avg': {
        if (args.length === 0) throw new Error('avg() requires at least 1 argument');
        let sumVal = new Decimal(0);
        for (let j = 0; j < args.length; j++) {
          sumVal = sumVal.plus(evalArg(j));
        }
        return sumVal.dividedBy(args.length);
      }
      default:
        throw new Error(`Unknown function "${name}()"`);
    }
  }

  // Execute full input line
  public execute(rawInput: string, ctx: EvalContext): CalculationResult {
    const { processed, wasPrepended } = this.preprocessInput(rawInput, !!ctx.ans);
    const tokens = this.tokenize(processed);
    const parseRes = this.parse(tokens);

    // Constant Assignment: const name = expr [to unit]
    if (parseRes.kind === 'constant_assignment') {
      const evalRes = this.evaluate(parseRes.ast, ctx);
      const constName = parseRes.targetVar!;

      if (!ctx.constants) {
        ctx.constants = new Map();
      }

      // Check conversion
      if (parseRes.targetUnitOrCurrency) {
        const target = parseRes.targetUnitOrCurrency;
        const targetDef = unitRegistry.resolveUnit(target);
        if (targetDef) {
          if (!areDimensionsEqual(evalRes.dimensions, targetDef.dimensions)) {
            throw new Error(`Cannot convert to "${target}" - incompatible physical dimensions`);
          }
          const converted = targetDef.fromBase(evalRes.value);
          ctx.constants.set(constName.toLowerCase(), { value: converted, unit: targetDef.symbol });
          return {
            resolvedInput: processed,
            result: converted.toString(),
            displayResult: `const ${constName} = ${converted.toString()} ${targetDef.symbol}`,
            numericResult: converted.toNumber(),
            type: 'assignment',
            assignedConst: constName,
            isConstant: true,
            unit: targetDef.symbol,
          };
        }
      }

      let displayStr: string;
      let unitStr: string | undefined;
      let storedVal: Decimal;

      if (!isDimensionless(evalRes.dimensions)) {
        if (evalRes.originalValue && evalRes.unit) {
          displayStr = `const ${constName} = ${evalRes.originalValue.toString()} ${evalRes.unit}`;
          unitStr = evalRes.unit;
          storedVal = evalRes.originalValue;
        } else {
          const dimInfo = KNOWN_DIMENSIONS[dimensionToKey(evalRes.dimensions)];
          const baseSymbol = dimInfo ? dimInfo.symbol : evalRes.unit || '';
          const formatted = formatWithBestSIPrefix(evalRes.value, baseSymbol, evalRes.preferredUnit, ctx.decimalPlaces);
          displayStr = `const ${constName} = ${formatted.display}`;
          unitStr = formatted.unitWithPrefix;
          storedVal = formatted.scaledValue;
        }
        ctx.constants.set(constName.toLowerCase(), { value: storedVal, unit: unitStr });
      } else {
        unitStr = evalRes.unit;
        storedVal = evalRes.value;
        displayStr = `const ${constName} = ${evalRes.value.toString()}${unitStr ? ' ' + unitStr : ''}`;
        ctx.constants.set(constName.toLowerCase(), { value: storedVal, unit: unitStr });
      }

      return {
        resolvedInput: processed,
        result: storedVal.toString(),
        displayResult: displayStr,
        numericResult: storedVal.toNumber(),
        type: 'assignment',
        assignedConst: constName,
        isConstant: true,
        unit: unitStr,
      };
    }

    // Variable Assignment: name = expr [to unit]
    if (parseRes.kind === 'assignment') {
      const evalRes = this.evaluate(parseRes.ast, ctx);
      const varName = parseRes.targetVar!;

      // Handle conversion override if provided
      if (parseRes.targetUnitOrCurrency) {
        const target = parseRes.targetUnitOrCurrency;
        const targetDef = unitRegistry.resolveUnit(target);
        if (targetDef) {
          if (!areDimensionsEqual(evalRes.dimensions, targetDef.dimensions)) {
            throw new Error(`Cannot convert to "${target}" - incompatible physical dimensions`);
          }
          const converted = targetDef.fromBase(evalRes.value);
          ctx.variables.set(varName.toLowerCase(), { value: converted, unit: targetDef.symbol });
          return {
            resolvedInput: processed,
            result: converted.toString(),
            displayResult: `${varName} = ${converted.toString()} ${targetDef.symbol}`,
            numericResult: converted.toNumber(),
            type: 'assignment',
            assignedVar: varName,
            unit: targetDef.symbol,
          };
        } else if (currencyEngine.isCurrency(target)) {
          if (!evalRes.unit) throw new Error(`Cannot convert to "${target}" without an initial currency`);
          const conv = currencyEngine.convert(evalRes.value, evalRes.unit, target);
          ctx.variables.set(varName.toLowerCase(), { value: conv.result, unit: conv.to.code });
          const decimals = conv.to.decimals ?? 2;
          const sym = conv.to.symbol ? (conv.to.symbol.length > 1 ? `${conv.to.symbol} ` : conv.to.symbol) : '';
          return {
            resolvedInput: processed,
            result: conv.result.toString(),
            displayResult: `${varName} = ${sym}${conv.result.toFixed(decimals)} ${conv.to.code}`,
            numericResult: conv.result.toNumber(),
            type: 'assignment',
            assignedVar: varName,
            unit: conv.to.code,
            conversionInfo: `Rate: 1 ${conv.from.code} = ${conv.rate.toFixed(4)} ${conv.to.code}`,
          };
        }
      }

      let displayStr: string;
      let unitStr: string | undefined;
      let storedVal: Decimal;

      if (!isDimensionless(evalRes.dimensions)) {
        if (evalRes.originalValue && evalRes.unit) {
          // If simple assignment like C = 200pF, preserve exact typed input
          displayStr = `${varName} = ${evalRes.originalValue.toString()} ${evalRes.unit}`;
          unitStr = evalRes.unit;
          storedVal = evalRes.originalValue;
        } else {
          const dimInfo = KNOWN_DIMENSIONS[dimensionToKey(evalRes.dimensions)];
          const baseSymbol = dimInfo ? dimInfo.symbol : evalRes.unit || '';
          const formatted = formatWithBestSIPrefix(evalRes.value, baseSymbol, evalRes.preferredUnit, ctx.decimalPlaces);
          displayStr = `${varName} = ${formatted.display}`;
          unitStr = formatted.unitWithPrefix;
          storedVal = formatted.scaledValue;
        }
        ctx.variables.set(varName.toLowerCase(), { value: storedVal, unit: unitStr });
      } else {
        unitStr = evalRes.unit;
        storedVal = evalRes.value;
        displayStr = `${varName} = ${evalRes.value.toString()}${unitStr ? ' ' + unitStr : ''}`;
        ctx.variables.set(varName.toLowerCase(), { value: storedVal, unit: unitStr });
      }

      return {
        resolvedInput: processed,
        result: storedVal.toString(),
        displayResult: displayStr,
        numericResult: storedVal.toNumber(),
        type: 'assignment',
        assignedVar: varName,
        unit: unitStr,
        conversionInfo: evalRes.contextDescription,
      };
    }

    // Conversion: expr to <targetUnitOrCurrency>
    if (parseRes.kind === 'conversion') {
      const evalRes = this.evaluate(parseRes.ast, ctx);
      const target = parseRes.targetUnitOrCurrency!;

      // 1. Physical Unit Target
      const targetDef = unitRegistry.resolveUnit(target);
      if (targetDef) {
        if (!areDimensionsEqual(evalRes.dimensions, targetDef.dimensions)) {
          const fromName = KNOWN_DIMENSIONS[dimensionToKey(evalRes.dimensions)]?.name || 'unknown quantity';
          throw new Error(
            `Cannot convert ${fromName} to ${targetDef.name} (${targetDef.symbol}) - incompatible physical dimensions`
          );
        }
        const converted = targetDef.fromBase(evalRes.value);
        const decPlaces = ctx.decimalPlaces !== undefined ? ctx.decimalPlaces : 6;
        const numStr = converted.isInteger()
          ? converted.toNumber().toLocaleString('en-US')
          : converted.toFixed(decPlaces).replace(/\.?0+$/, '');

        return {
          resolvedInput: processed,
          result: converted.toString(),
          displayResult: `${numStr} ${targetDef.symbol}`,
          numericResult: converted.toNumber(),
          type: 'unit_conversion',
          unit: targetDef.symbol,
          targetUnit: targetDef.symbol,
          conversionInfo: evalRes.contextDescription,
        };
      }

      // 2. Currency Target
      if (currencyEngine.isCurrency(target)) {
        if (!evalRes.unit) throw new Error(`Source value does not have a currency to convert to "${target}"`);
        const conv = currencyEngine.convert(evalRes.value, evalRes.unit, target);
        const decimals = conv.to.decimals ?? 2;
        const sym = conv.to.symbol ? (conv.to.symbol.length > 1 ? `${conv.to.symbol} ` : conv.to.symbol) : '';
        return {
          resolvedInput: processed,
          result: conv.result.toString(),
          displayResult: `${sym}${conv.result.toFixed(decimals)} ${conv.to.code}`,
          numericResult: conv.result.toNumber(),
          type: 'currency_conversion',
          unit: conv.to.code,
          targetUnit: conv.to.code,
          conversionInfo: `Rate: 1 ${conv.from.code} = ${conv.rate.toFixed(4)} ${conv.to.code}`,
        };
      }

      throw new Error(`Unrecognized target unit or currency: "${target}"`);
    }

    // Standard Math / Physical Calculation
    const evalRes = this.evaluate(parseRes.ast, ctx);

    // Dimension-Aware Result Formatting
    if (!isDimensionless(evalRes.dimensions)) {
      const dimInfo = KNOWN_DIMENSIONS[dimensionToKey(evalRes.dimensions)];
      const baseSymbol = dimInfo ? dimInfo.symbol : evalRes.unit || '';
      const formatted = formatWithBestSIPrefix(evalRes.value, baseSymbol, evalRes.preferredUnit, ctx.decimalPlaces);

      return {
        resolvedInput: wasPrepended ? processed : rawInput,
        result: formatted.display,
        displayResult: formatted.display,
        numericResult: formatted.scaledValue.toNumber(),
        type: 'math',
        unit: formatted.unitWithPrefix,
        conversionInfo: evalRes.contextDescription || (dimInfo ? dimInfo.contextDescription : undefined),
      };
    }

    // Dimensionless scalar
    const decPlaces = ctx.decimalPlaces !== undefined ? ctx.decimalPlaces : 6;
    const formattedVal = ctx.engineering
      ? evalRes.value.toExponential(decPlaces)
      : (evalRes.value.isInteger()
          ? evalRes.value.toString()
          : evalRes.value.toFixed(decPlaces).replace(/\.?0+$/, ''));

    return {
      resolvedInput: wasPrepended ? processed : rawInput,
      result: formattedVal,
      displayResult: `${formattedVal}${evalRes.unit ? ' ' + evalRes.unit : ''}`,
      numericResult: evalRes.value.toNumber(),
      type: 'math',
      unit: evalRes.unit,
      conversionInfo: evalRes.contextDescription,
    };
  }
}

export const calcEngine = new CalculationEngine();
