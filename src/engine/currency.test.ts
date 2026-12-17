import { describe, it, expect } from 'vitest';
import { sanitizeRates, DEFAULT_FALLBACK_RATES } from './currency';

const good = () => ({ ...DEFAULT_FALLBACK_RATES });

describe('sanitizeRates', () => {
  it('accepts a normal USD-based table', () => {
    const out = sanitizeRates(good());
    expect(out?.EUR).toBe(DEFAULT_FALLBACK_RATES.EUR);
  });

  it('upper-cases codes, parses numeric strings, drops junk entries', () => {
    const raw: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(good())) raw[k.toLowerCase()] = String(v);
    raw['1inch'] = 0.5;
    raw['xyz'] = -1;
    raw['abc'] = 'NaN';
    const out = sanitizeRates(raw)!;
    expect(out.EUR).toBe(DEFAULT_FALLBACK_RATES.EUR);
    expect(out).not.toHaveProperty('1INCH');
    expect(out).not.toHaveProperty('XYZ');
    expect(out).not.toHaveProperty('ABC');
  });

  it('rejects non-objects and tiny tables', () => {
    expect(sanitizeRates(null)).toBeUndefined();
    expect(sanitizeRates('rates')).toBeUndefined();
    expect(sanitizeRates({ EUR: 0.9, GBP: 0.75, JPY: 150 })).toBeUndefined();
  });

  it('rejects a table with the wrong base (EUR far off)', () => {
    const raw = good();
    raw.EUR = 1 / raw.EUR * 10; // implausible
    expect(sanitizeRates(raw)).toBeUndefined();
  });

  it('rejects a table missing an anchor currency', () => {
    const raw: Record<string, number> = good();
    delete raw.JPY;
    expect(sanitizeRates(raw)).toBeUndefined();
  });
});
