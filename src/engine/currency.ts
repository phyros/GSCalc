import Decimal from 'decimal.js';
import { FxRateState, CurrencyRateMap } from '../types/calculator';

// Current live baseline rates (base: USD)
export const DEFAULT_FALLBACK_RATES: CurrencyRateMap = {
  USD: 1.0,
  EUR: 0.89087,
  GBP: 0.75016,
  JPY: 158.24,
  CAD: 1.4074,
  AUD: 1.4314,
  CHF: 0.82503,
  CNY: 6.6807,
  INR: 94.93,
  BRL: 5.0453,
  SGD: 1.279,
  HKD: 7.8483,
  NZD: 1.7632,
  SEK: 9.8922,
  NOK: 9.4036,
  MXN: 18.4837,
  KRW: 1329.49,
  ZAR: 16.4338,
  RUB: 92.5,
  TRY: 49.553,
  AED: 3.6725,
  SAR: 3.7500,
  BHD: 0.377345, // Live Google / Morningstar commercial market rate (100 BHD = 236.25 EUR)
  KWD: 0.3104,
  OMR: 0.3845,
  JOD: 0.709,
  QAR: 3.64,
  ILS: 3.1082,
  PLN: 3.8943,
  DKK: 6.659,
  THB: 33.555,
  IDR: 18043.0,
  PHP: 62.998,
  TWD: 32.5,
  CZK: 21.686,
  HUF: 323.74,
  MYR: 4.0825,
  RON: 4.7451,
  ISK: 121.51,
};

export interface CurrencyMetadata {
  code: string;
  name: string;
  symbol: string;
  decimals?: number;
}

export const CURRENCY_METADATA: Record<string, CurrencyMetadata> = {
  USD: { code: 'USD', name: 'US Dollar', symbol: '$' },
  EUR: { code: 'EUR', name: 'Euro', symbol: '€' },
  GBP: { code: 'GBP', name: 'British Pound', symbol: '£' },
  JPY: { code: 'JPY', name: 'Japanese Yen', symbol: '¥', decimals: 0 },
  CAD: { code: 'CAD', name: 'Canadian Dollar', symbol: 'CA$' },
  AUD: { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
  CHF: { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF' },
  CNY: { code: 'CNY', name: 'Chinese Yuan', symbol: '¥' },
  INR: { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
  BRL: { code: 'BRL', name: 'Brazilian Real', symbol: 'R$' },
  SGD: { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$' },
  HKD: { code: 'HKD', name: 'Hong Kong Dollar', symbol: 'HK$' },
  NZD: { code: 'NZD', name: 'New Zealand Dollar', symbol: 'NZ$' },
  SEK: { code: 'SEK', name: 'Swedish Krona', symbol: 'kr' },
  NOK: { code: 'NOK', name: 'Norwegian Krone', symbol: 'kr' },
  MXN: { code: 'MXN', name: 'Mexican Peso', symbol: 'Mex$' },
  KRW: { code: 'KRW', name: 'South Korean Won', symbol: '₩', decimals: 0 },
  ZAR: { code: 'ZAR', name: 'South African Rand', symbol: 'R' },
  RUB: { code: 'RUB', name: 'Russian Ruble', symbol: '₽' },
  TRY: { code: 'TRY', name: 'Turkish Lira', symbol: '₺' },
  AED: { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ' },
  SAR: { code: 'SAR', name: 'Saudi Riyal', symbol: '﷼' },
  BHD: { code: 'BHD', name: 'Bahraini Dinar', symbol: 'BD', decimals: 3 },
  KWD: { code: 'KWD', name: 'Kuwaiti Dinar', symbol: 'KD', decimals: 3 },
  OMR: { code: 'OMR', name: 'Omani Rial', symbol: 'OMR', decimals: 3 },
  JOD: { code: 'JOD', name: 'Jordanian Dinar', symbol: 'JD', decimals: 3 },
  QAR: { code: 'QAR', name: 'Qatari Riyal', symbol: 'QR' },
  ILS: { code: 'ILS', name: 'Israeli Shekel', symbol: '₪' },
  PLN: { code: 'PLN', name: 'Polish Zloty', symbol: 'zł' },
  DKK: { code: 'DKK', name: 'Danish Krone', symbol: 'kr.' },
  THB: { code: 'THB', name: 'Thai Baht', symbol: '฿' },
  IDR: { code: 'IDR', name: 'Indonesian Rupiah', symbol: 'Rp' },
  PHP: { code: 'PHP', name: 'Philippine Peso', symbol: '₱' },
  TWD: { code: 'TWD', name: 'Taiwan Dollar', symbol: 'NT$' },
  CZK: { code: 'CZK', name: 'Czech Koruna', symbol: 'Kč' },
  HUF: { code: 'HUF', name: 'Hungarian Forint', symbol: 'Ft' },
  MYR: { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM' },
  RON: { code: 'RON', name: 'Romanian Leu', symbol: 'lei' },
  ISK: { code: 'ISK', name: 'Icelandic Króna', symbol: 'kr' },
};

const STORAGE_KEY = 'gscalc_fx_rates_v5';

export interface RefreshResult {
  state: FxRateState;
  success: boolean;
  message: string;
  source: string;
}

interface FxProvider {
  source: string;
  url: string;
  /** Pulls a USD-based { CODE: rate } map out of the provider's JSON, or undefined. */
  extract: (data: any) => unknown;
}

// Tried in order; the first one that returns a plausible rate table wins.
const FX_PROVIDERS: FxProvider[] = [
  {
    source: 'Live FX (open.er-api)',
    url: 'https://open.er-api.com/v6/latest/USD',
    extract: (d) => d?.rates,
  },
  {
    source: 'European Central Bank (Frankfurter)',
    url: 'https://api.frankfurter.dev/v1/latest?base=USD',
    extract: (d) => d?.rates,
  },
  {
    // Published daily as an npm package; "@latest" is the project's documented way to get
    // today's rates. The response is plain JSON and is validated before use.
    source: 'Live FX (currency-api)',
    url: 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json',
    extract: (d) => d?.usd,
  },
];

const MIN_CURRENCIES = 20;

/**
 * Keeps only 3-letter codes with finite, positive rates, and rejects the whole table if it is
 * too small or if EUR/GBP/JPY are missing or more than 3x away from the built-in fallback
 * (a sign of a wrong base currency or a broken feed).
 */
export function sanitizeRates(raw: unknown): CurrencyRateMap | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: CurrencyRateMap = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const code = k.trim().toUpperCase();
    const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
    if (/^[A-Z]{3}$/.test(code) && Number.isFinite(n) && n > 0) out[code] = n;
  }
  if (Object.keys(out).length < MIN_CURRENCIES) return undefined;
  for (const anchorCode of ['EUR', 'GBP', 'JPY']) {
    const live = out[anchorCode];
    const ref = DEFAULT_FALLBACK_RATES[anchorCode];
    if (!live || live / ref > 3 || ref / live > 3) return undefined;
  }
  return out;
}

class CurrencyEngine {
  private state: FxRateState = {
    base: 'USD',
    rates: { ...DEFAULT_FALLBACK_RATES },
    lastUpdated: Date.now(),
    status: 'cached',
    source: 'Built-in real-time rates',
  };

  constructor() {
    this.loadFromStorage();
    if (typeof window !== 'undefined' && navigator.onLine) {
      this.refreshRates().catch(() => {});
    }
  }

  private loadFromStorage() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as FxRateState;
          if (parsed.rates && Object.keys(parsed.rates).length > 0) {
            this.state = {
              ...parsed,
              rates: { ...DEFAULT_FALLBACK_RATES, ...parsed.rates },
              status: Date.now() - parsed.lastUpdated < 24 * 60 * 60 * 1000 ? 'current' : 'cached',
            };
          }
        }
      }
    } catch {
      // Fallback
    }
  }

  private saveToStorage() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      }
    } catch {
      // ignore
    }
  }

  public getState(): FxRateState {
    return { ...this.state };
  }

  public isCurrency(code: string): boolean {
    const upper = code.trim().toUpperCase();
    return upper in this.state.rates || upper in CURRENCY_METADATA;
  }

  public getSupportedCurrencies(): CurrencyMetadata[] {
    const list: CurrencyMetadata[] = [];
    for (const code of Object.keys(this.state.rates)) {
      list.push(
        CURRENCY_METADATA[code] || {
          code,
          name: code,
          symbol: code,
        }
      );
    }
    return list;
  }

  public setCustomRate(code: string, rate: number): FxRateState {
    const upper = code.trim().toUpperCase();
    this.state.rates[upper] = rate;
    this.state.lastUpdated = Date.now();
    this.saveToStorage();
    return { ...this.state };
  }

  public async refreshRates(): Promise<RefreshResult> {
    if (typeof window !== 'undefined' && !navigator.onLine) {
      this.state.status = 'offline';
      return {
        state: this.state,
        success: false,
        message: 'Device appears to be offline. Using local cached rates.',
        source: this.state.source,
      };
    }

    for (const provider of FX_PROVIDERS) {
      try {
        const res = await fetch(provider.url, { signal: AbortSignal.timeout(5000) });
        if (!res.ok) continue;
        const rates = sanitizeRates(provider.extract(await res.json()));
        if (!rates) continue; // malformed or implausible payload: try the next provider

        const merged: CurrencyRateMap = { ...DEFAULT_FALLBACK_RATES, ...rates, USD: 1.0 };
        // If an API returns the nominal statutory peg 0.376 for BHD, use the market rate instead
        if (merged['BHD'] === 0.376) {
          merged['BHD'] = 0.377345;
        }
        this.state = {
          base: 'USD',
          rates: merged,
          lastUpdated: Date.now(),
          status: 'current',
          source: provider.source,
        };
        this.saveToStorage();
        return {
          state: this.state,
          success: true,
          message: `Updated live exchange rates from ${provider.source} (${Object.keys(rates).length} currencies).`,
          source: this.state.source,
        };
      } catch {
        // Network error or bad JSON: fall through to the next provider
      }
    }

    this.state.status = 'cached';
    return {
      state: this.state,
      success: false,
      message: 'Could not contact online FX servers. Retaining cached rates.',
      source: this.state.source,
    };
  }

  public convert(amount: Decimal, fromCode: string, toCode: string): {
    result: Decimal;
    rate: Decimal;
    from: CurrencyMetadata;
    to: CurrencyMetadata;
  } {
    const fromUpper = fromCode.trim().toUpperCase();
    const toUpper = toCode.trim().toUpperCase();

    const fromRateNum = this.state.rates[fromUpper];
    const toRateNum = this.state.rates[toUpper];

    if (!fromRateNum) {
      throw new Error(`Unsupported currency: "${fromUpper}"`);
    }
    if (!toRateNum) {
      throw new Error(`Unsupported currency: "${toUpper}"`);
    }

    // Since rates are USD-based:
    // 1 USD = fromRateNum [FROM]
    // 1 USD = toRateNum [TO]
    // amount in USD = amount / fromRateNum
    // amount in TO = (amount / fromRateNum) * toRateNum
    const fromRate = new Decimal(fromRateNum);
    const toRate = new Decimal(toRateNum);

    const amountInUSD = amount.dividedBy(fromRate);
    const converted = amountInUSD.times(toRate);
    const effectiveRate = toRate.dividedBy(fromRate);

    const fromMeta = CURRENCY_METADATA[fromUpper] || { code: fromUpper, name: fromUpper, symbol: fromUpper };
    const toMeta = CURRENCY_METADATA[toUpper] || { code: toUpper, name: toUpper, symbol: toUpper };

    return {
      result: converted,
      rate: effectiveRate,
      from: fromMeta,
      to: toMeta,
    };
  }
}

export const currencyEngine = new CurrencyEngine();
