import { describe, it, expect } from 'vitest';
import Decimal from 'decimal.js';
import { calcEngine, EvalContext } from './calculator';

function ctx(overrides: Partial<EvalContext> = {}): EvalContext {
  return { variables: new Map(), constants: new Map(), angleMode: 'deg', ...overrides };
}

function calc(input: string, c: EvalContext = ctx()): string {
  return calcEngine.execute(input, c).displayResult;
}

describe('arithmetic', () => {
  it.each([
    ['2^8', '256'],
    ['1.5e-6*2', '0.000003'],
    ['0.1+0.2', '0.3'],
    ['(1 + 2) * 3', '9'],
    ['10 / 4', '2.5'],
  ])('%s = %s', (input, expected) => {
    expect(calc(input)).toBe(expected);
  });

  it('throws on division by zero', () => {
    expect(() => calc('1/0')).toThrow(/division by zero/i);
  });
});

describe('unary minus and exponent precedence', () => {
  it.each([
    ['-2^2', '-4'],
    ['(-2)^2', '4'],
    ['2^-1', '0.5'],
    ['2^3^2', '512'],
    ['-2^-2', '-0.25'],
    ['--3', '3'],
    ['3 * -2', '-6'],
    ['-3 + 5', '2'],
  ])('%s = %s', (input, expected) => {
    expect(calc(input)).toBe(expected);
  });
});

describe('percentages', () => {
  it.each([
    ['10%', '0.1'],
    ['200 * 10%', '20'],
    ['200 + 10%', '200.1'],
    ['200 + 10% of 200', '220'],
  ])('%s = %s', (input, expected) => {
    expect(calc(input)).toBe(expected);
  });
});

describe('functions and constants', () => {
  it.each([
    ['sqrt(16)', '4'],
    ['factorial(5)', '120'],
    ['avg(1, 2, 3)', '2'],
    ['round(pi, 3)', '3.142'],
    ['sin(30)', '0.5'],
    ['abs(-7)', '7'],
  ])('%s = %s', (input, expected) => {
    expect(calc(input)).toBe(expected);
  });

  it('uses radians when angle mode is rad', () => {
    expect(calc('cos(pi)', ctx({ angleMode: 'rad' }))).toBe('-1');
  });
});

describe('variables, constants and ans', () => {
  it('reads user variables and constants', () => {
    const c = ctx();
    c.variables.set('price', { value: new Decimal(1250) });
    c.constants!.set('column', { value: new Decimal(85) });
    expect(calc('price * (1 + 0.1)', c)).toBe('1375');
    expect(calc('column * 2', c)).toBe('170');
  });

  it('prepends ans when input starts with a binary operator', () => {
    const res = calcEngine.execute('* 2', ctx({ ans: new Decimal(150) }));
    expect(res.displayResult).toBe('300');
  });

  it('refuses to assign to reserved names', () => {
    expect(() => calc('pi = 3')).toThrow(/reserved/i);
  });
});

describe('unit conversion', () => {
  it.each([
    ['100 km to mi', '62.137119 mi'],
    ['32 c to f', '89.6 f'],
    ['5 GB in MB', '5,000 MB'],
    ['(10 + 5) * 2 m to ft', '98.425197 ft'],
  ])('%s = %s', (input, expected) => {
    expect(calc(input)).toBe(expected);
  });

  it('derives amps from volts over ohms', () => {
    const res = calcEngine.execute('12 V / 4 ohm', ctx());
    expect(res.displayResult).toBe('3 A');
    expect(res.unit).toBe('A');
  });
});
