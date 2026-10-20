import Decimal from 'decimal.js';

/**
 * SI Base Dimensions:
 * L     - Length (meter, m)
 * M     - Mass (kilogram, kg)
 * T     - Time (second, s)
 * I     - Electric current (ampere, A)
 * Theta - Thermodynamic temperature (kelvin, K)
 * N     - Amount of substance (mole, mol)
 * J     - Luminous intensity (candela, cd)
 */
export interface DimensionVector {
  readonly L: number;
  readonly M: number;
  readonly T: number;
  readonly I: number;
  readonly Theta: number;
  readonly N: number;
  readonly J: number;
}

export const DIMENSIONLESS: DimensionVector = Object.freeze({
  L: 0,
  M: 0,
  T: 0,
  I: 0,
  Theta: 0,
  N: 0,
  J: 0,
});

export function areDimensionsEqual(a: DimensionVector, b: DimensionVector): boolean {
  return (
    a.L === b.L &&
    a.M === b.M &&
    a.T === b.T &&
    a.I === b.I &&
    a.Theta === b.Theta &&
    a.N === b.N &&
    a.J === b.J
  );
}

export function isDimensionless(d: DimensionVector): boolean {
  return (
    d.L === 0 &&
    d.M === 0 &&
    d.T === 0 &&
    d.I === 0 &&
    d.Theta === 0 &&
    d.N === 0 &&
    d.J === 0
  );
}

export function multiplyDimensions(a: DimensionVector, b: DimensionVector): DimensionVector {
  return {
    L: a.L + b.L,
    M: a.M + b.M,
    T: a.T + b.T,
    I: a.I + b.I,
    Theta: a.Theta + b.Theta,
    N: a.N + b.N,
    J: a.J + b.J,
  };
}

export function divideDimensions(a: DimensionVector, b: DimensionVector): DimensionVector {
  return {
    L: a.L - b.L,
    M: a.M - b.M,
    T: a.T - b.T,
    I: a.I - b.I,
    Theta: a.Theta - b.Theta,
    N: a.N - b.N,
    J: a.J - b.J,
  };
}

export function powerDimensions(d: DimensionVector, exponent: number): DimensionVector {
  return {
    L: d.L * exponent,
    M: d.M * exponent,
    T: d.T * exponent,
    I: d.I * exponent,
    Theta: d.Theta * exponent,
    N: d.N * exponent,
    J: d.J * exponent,
  };
}

export function dimensionToKey(d: DimensionVector): string {
  return `L:${d.L},M:${d.M},T:${d.T},I:${d.I},Th:${d.Theta},N:${d.N},J:${d.J}`;
}

export interface DimensionInfo {
  name: string;
  baseUnit: string;
  symbol: string;
  contextFormula?: string;
  contextDescription?: string;
}

export const KNOWN_DIMENSIONS: Record<string, DimensionInfo> = {
  // Electric & Magnetic Quantities
  [dimensionToKey({ L: 0, M: 0, T: 0, I: 1, Theta: 0, N: 0, J: 0 })]: {
    name: 'Electric Current',
    baseUnit: 'ampere',
    symbol: 'A',
  },
  [dimensionToKey({ L: 0, M: 0, T: 1, I: 1, Theta: 0, N: 0, J: 0 })]: {
    name: 'Electric Charge',
    baseUnit: 'coulomb',
    symbol: 'C',
    contextDescription: 'Electric charge (Q = C × V)',
  },
  [dimensionToKey({ L: 2, M: 1, T: -3, I: -1, Theta: 0, N: 0, J: 0 })]: {
    name: 'Voltage / Electric Potential',
    baseUnit: 'volt',
    symbol: 'V',
    contextDescription: 'Voltage (V = I × R)',
  },
  [dimensionToKey({ L: 2, M: 1, T: -3, I: -2, Theta: 0, N: 0, J: 0 })]: {
    name: 'Electrical Resistance',
    baseUnit: 'ohm',
    symbol: 'Ω',
    contextDescription: 'Resistance (R = V / I)',
  },
  [dimensionToKey({ L: -2, M: -1, T: 3, I: 2, Theta: 0, N: 0, J: 0 })]: {
    name: 'Electrical Conductance',
    baseUnit: 'siemens',
    symbol: 'S',
    contextDescription: 'Conductance (G = 1 / R)',
  },
  [dimensionToKey({ L: -2, M: -1, T: 4, I: 2, Theta: 0, N: 0, J: 0 })]: {
    name: 'Capacitance',
    baseUnit: 'farad',
    symbol: 'F',
    contextDescription: 'Capacitance (C = Q / V)',
  },
  [dimensionToKey({ L: 2, M: 1, T: -2, I: -2, Theta: 0, N: 0, J: 0 })]: {
    name: 'Inductance',
    baseUnit: 'henry',
    symbol: 'H',
    contextDescription: 'Inductance (L = V / (dI/dt))',
  },
  [dimensionToKey({ L: 2, M: 1, T: -2, I: -1, Theta: 0, N: 0, J: 0 })]: {
    name: 'Magnetic Flux',
    baseUnit: 'weber',
    symbol: 'Wb',
  },
  [dimensionToKey({ L: 0, M: 1, T: -2, I: -1, Theta: 0, N: 0, J: 0 })]: {
    name: 'Magnetic Flux Density',
    baseUnit: 'tesla',
    symbol: 'T',
  },

  // Mechanics & Energy Quantities
  [dimensionToKey({ L: 2, M: 1, T: -3, I: 0, Theta: 0, N: 0, J: 0 })]: {
    name: 'Power',
    baseUnit: 'watt',
    symbol: 'W',
    contextDescription: 'Electrical power (P = V × I)',
  },
  [dimensionToKey({ L: 2, M: 1, T: -2, I: 0, Theta: 0, N: 0, J: 0 })]: {
    name: 'Energy / Work',
    baseUnit: 'joule',
    symbol: 'J',
    contextDescription: 'Energy (E = P × t)',
  },
  [dimensionToKey({ L: 0, M: 0, T: -1, I: 0, Theta: 0, N: 0, J: 0 })]: {
    name: 'Frequency',
    baseUnit: 'hertz',
    symbol: 'Hz',
  },
  [dimensionToKey({ L: 0, M: 0, T: 1, I: 0, Theta: 0, N: 0, J: 0 })]: {
    name: 'Time',
    baseUnit: 'second',
    symbol: 's',
  },
  [dimensionToKey({ L: 1, M: 0, T: 0, I: 0, Theta: 0, N: 0, J: 0 })]: {
    name: 'Length',
    baseUnit: 'meter',
    symbol: 'm',
  },
  [dimensionToKey({ L: 2, M: 0, T: 0, I: 0, Theta: 0, N: 0, J: 0 })]: {
    name: 'Area',
    baseUnit: 'square meter',
    symbol: 'm²',
  },
  [dimensionToKey({ L: 3, M: 0, T: 0, I: 0, Theta: 0, N: 0, J: 0 })]: {
    name: 'Volume',
    baseUnit: 'cubic meter',
    symbol: 'm³',
  },
  [dimensionToKey({ L: 0, M: 1, T: 0, I: 0, Theta: 0, N: 0, J: 0 })]: {
    name: 'Mass',
    baseUnit: 'kilogram',
    symbol: 'kg',
  },
  [dimensionToKey({ L: 1, M: 1, T: -2, I: 0, Theta: 0, N: 0, J: 0 })]: {
    name: 'Force',
    baseUnit: 'newton',
    symbol: 'N',
  },
  [dimensionToKey({ L: -1, M: 1, T: -2, I: 0, Theta: 0, N: 0, J: 0 })]: {
    name: 'Pressure',
    baseUnit: 'pascal',
    symbol: 'Pa',
  },
  [dimensionToKey({ L: 1, M: 0, T: -1, I: 0, Theta: 0, N: 0, J: 0 })]: {
    name: 'Velocity',
    baseUnit: 'meter per second',
    symbol: 'm/s',
  },
  [dimensionToKey({ L: 1, M: 0, T: -2, I: 0, Theta: 0, N: 0, J: 0 })]: {
    name: 'Acceleration',
    baseUnit: 'meter per second squared',
    symbol: 'm/s²',
  },
  [dimensionToKey({ L: 0, M: 0, T: 0, I: 0, Theta: 1, N: 0, J: 0 })]: {
    name: 'Temperature',
    baseUnit: 'kelvin',
    symbol: 'K',
  },
};

export interface SIPrefix {
  symbol: string;
  name: string;
  power: number;
  factor: Decimal;
}

export const SI_PREFIXES: SIPrefix[] = [
  { symbol: 'T', name: 'tera', power: 12, factor: new Decimal('1e12') },
  { symbol: 'G', name: 'giga', power: 9, factor: new Decimal('1e9') },
  { symbol: 'M', name: 'mega', power: 6, factor: new Decimal('1e6') },
  { symbol: 'k', name: 'kilo', power: 3, factor: new Decimal('1e3') },
  { symbol: '', name: '', power: 0, factor: new Decimal('1') },
  { symbol: 'm', name: 'milli', power: -3, factor: new Decimal('1e-3') },
  { symbol: 'µ', name: 'micro', power: -6, factor: new Decimal('1e-6') },
  { symbol: 'n', name: 'nano', power: -9, factor: new Decimal('1e-9') },
  { symbol: 'p', name: 'pico', power: -12, factor: new Decimal('1e-12') },
  { symbol: 'f', name: 'femto', power: -15, factor: new Decimal('1e-15') },
];

/**
 * Intelligent SI formatting: chooses the most natural SI prefix (e.g. 3.6 nC, 47 µF, 4.7 MΩ, 1.2 mA)
 */
export function formatWithBestSIPrefix(
  valInBase: Decimal,
  baseSymbol: string,
  preferredUnit?: string,
  decimalPlaces = 6
): { display: string; scaledValue: Decimal; unitWithPrefix: string } {
  if (valInBase.isZero()) {
    return {
      display: `0 ${baseSymbol}`,
      scaledValue: new Decimal(0),
      unitWithPrefix: baseSymbol,
    };
  }

  // Handle special case for Energy when hours (h) or Wh were involved
  if (baseSymbol === 'J' && (preferredUnit === 'h' || preferredUnit === 'Wh' || preferredUnit === 'kWh')) {
    const whVal = valInBase.dividedBy(3600);
    const absWh = whVal.abs();
    if (absWh.gte(1e6)) {
      const scaled = whVal.dividedBy(1e6);
      const str = scaled.isInteger()
        ? scaled.toNumber().toLocaleString('en-US')
        : scaled.toFixed(decimalPlaces).replace(/\.?0+$/, '');
      return { display: `${str} MWh`, scaledValue: scaled, unitWithPrefix: 'MWh' };
    }
    if (absWh.gte(1000)) {
      const scaled = whVal.dividedBy(1000);
      const str = scaled.isInteger()
        ? scaled.toNumber().toLocaleString('en-US')
        : scaled.toFixed(decimalPlaces).replace(/\.?0+$/, '');
      return { display: `${str} kWh`, scaledValue: scaled, unitWithPrefix: 'kWh' };
    }
    if (absWh.gte(0.1)) {
      const str = whVal.isInteger()
        ? whVal.toNumber().toLocaleString('en-US')
        : whVal.toFixed(decimalPlaces).replace(/\.?0+$/, '');
      return { display: `${str} Wh`, scaledValue: whVal, unitWithPrefix: 'Wh' };
    }
  }

  // Handle Time: seconds >= 1 s don't use prefixes (e.g. 1 s, 15 s), but < 1 s use ms, µs, ns
  if (baseSymbol === 's') {
    const absVal = valInBase.abs();
    if (absVal.gte(1)) {
      const str = valInBase.isInteger()
        ? valInBase.toNumber().toLocaleString('en-US')
        : valInBase.toFixed(decimalPlaces).replace(/\.?0+$/, '');
      return {
        display: `${str} s`,
        scaledValue: valInBase,
        unitWithPrefix: 's',
      };
    }
  }

  const absVal = valInBase.abs();

  // Pick suitable prefix
  let chosenPrefix = SI_PREFIXES.find((p) => p.power === 0)!;

  for (const prefix of SI_PREFIXES) {
    if (prefix.power === 0) continue;
    // Lower threshold for prefix selection: e.g. 0.001 to 999
    if (prefix.power > 0 && absVal.gte(prefix.factor)) {
      chosenPrefix = prefix;
      break;
    }
    if (prefix.power < 0 && absVal.lt(new Decimal(10).pow(prefix.power + 3))) {
      chosenPrefix = prefix;
      // Continue searching down if it's even smaller
    }
  }

  // If in standard range [0.1, 999], use no prefix
  if (absVal.gte(0.1) && absVal.lt(1000)) {
    chosenPrefix = SI_PREFIXES.find((p) => p.power === 0)!;
  }

  const scaled = valInBase.dividedBy(chosenPrefix.factor);
  const numStr = scaled.isInteger()
    ? scaled.toString()
    : scaled.toFixed(decimalPlaces).replace(/\.?0+$/, '');

  const unitWithPrefix = `${chosenPrefix.symbol}${baseSymbol}`;
  return {
    display: `${numStr} ${unitWithPrefix}`,
    scaledValue: scaled,
    unitWithPrefix,
  };
}

export function detectPhysicalContext(
  op: string,
  leftDims: DimensionVector,
  rightDims: DimensionVector,
  resultDims: DimensionVector
): string | undefined {
  const leftKey = dimensionToKey(leftDims);
  const rightKey = dimensionToKey(rightDims);

  const dimCap = dimensionToKey({ L: -2, M: -1, T: 4, I: 2, Theta: 0, N: 0, J: 0 });
  const dimVolt = dimensionToKey({ L: 2, M: 1, T: -3, I: -1, Theta: 0, N: 0, J: 0 });
  const dimCurr = dimensionToKey({ L: 0, M: 0, T: 0, I: 1, Theta: 0, N: 0, J: 0 });
  const dimRes = dimensionToKey({ L: 2, M: 1, T: -3, I: -2, Theta: 0, N: 0, J: 0 });
  const dimPwr = dimensionToKey({ L: 2, M: 1, T: -3, I: 0, Theta: 0, N: 0, J: 0 });
  const dimTime = dimensionToKey({ L: 0, M: 0, T: 1, I: 0, Theta: 0, N: 0, J: 0 });
  const dimInd = dimensionToKey({ L: 2, M: 1, T: -2, I: -2, Theta: 0, N: 0, J: 0 });

  if (op === '*') {
    // Capacitance * Voltage -> Charge
    if ((leftKey === dimCap && rightKey === dimVolt) || (leftKey === dimVolt && rightKey === dimCap)) {
      return 'Electric charge (Q = C × V)';
    }
    // Voltage * Current -> Power
    if ((leftKey === dimVolt && rightKey === dimCurr) || (leftKey === dimCurr && rightKey === dimVolt)) {
      return 'Electrical power (P = V × I)';
    }
    // Current * Resistance -> Voltage
    if ((leftKey === dimCurr && rightKey === dimRes) || (leftKey === dimRes && rightKey === dimCurr)) {
      return 'Voltage (V = I × R)';
    }
    // Power * Time -> Energy
    if ((leftKey === dimPwr && rightKey === dimTime) || (leftKey === dimTime && rightKey === dimPwr)) {
      return 'Energy (E = P × t)';
    }
    // Resistance * Capacitance -> Time (RC time constant)
    if ((leftKey === dimRes && rightKey === dimCap) || (leftKey === dimCap && rightKey === dimRes)) {
      return 'RC time constant (τ = R × C)';
    }
    // Current * Time -> Charge
    if ((leftKey === dimCurr && rightKey === dimTime) || (leftKey === dimTime && rightKey === dimCurr)) {
      return 'Electric charge (Q = I × t)';
    }
  }

  if (op === '/') {
    // Voltage / Current -> Resistance
    if (leftKey === dimVolt && rightKey === dimCurr) {
      return 'Resistance (R = V / I)';
    }
    // Voltage / Resistance -> Current
    if (leftKey === dimVolt && rightKey === dimRes) {
      return 'Electric current (I = V / R)';
    }
    // Power / Voltage -> Current
    if (leftKey === dimPwr && rightKey === dimVolt) {
      return 'Electric current (I = P / V)';
    }
    // Power / Current -> Voltage
    if (leftKey === dimPwr && rightKey === dimCurr) {
      return 'Voltage (V = P / I)';
    }
    // Inductance / Resistance -> Time (RL time constant)
    if (leftKey === dimInd && rightKey === dimRes) {
      return 'RL time constant (τ = L / R)';
    }
  }

  // Fallback to dimension's own context description if available
  const resKey = dimensionToKey(resultDims);
  return KNOWN_DIMENSIONS[resKey]?.contextDescription;
}
