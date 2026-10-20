import Decimal from 'decimal.js';
import { DimensionVector, DIMENSIONLESS } from './dimensions';

export interface UnitDefinition {
  canonical: string;
  category: string;
  dimensions: DimensionVector;
  multiplier: Decimal;
  aliases: string[];
  toBase: (val: Decimal) => Decimal;
  fromBase: (val: Decimal) => Decimal;
  symbol: string;
  name: string;
}

export interface UnitCategoryInfo {
  name: string;
  description: string;
  units: { symbol: string; name: string; aliases: string[] }[];
}

class UnitRegistry {
  private units: Map<string, UnitDefinition> = new Map();
  private exactMap: Map<string, UnitDefinition> = new Map();
  private aliasMap: Map<string, string> = new Map();
  private categories: Map<string, UnitCategoryInfo> = new Map();

  constructor() {
    this.registerAll();
  }

  private addCategory(key: string, name: string, description: string) {
    this.categories.set(key, { name, description, units: [] });
  }

  private register(
    categoryKey: string,
    canonical: string,
    name: string,
    aliases: string[],
    dimensions: DimensionVector,
    toBaseRatio: number | Decimal | ((v: Decimal) => Decimal),
    fromBaseRatio?: number | Decimal | ((v: Decimal) => Decimal)
  ) {
    const mult = typeof toBaseRatio === 'number'
      ? new Decimal(toBaseRatio)
      : (toBaseRatio instanceof Decimal ? toBaseRatio : new Decimal(1));

    const toBase = typeof toBaseRatio === 'function'
      ? toBaseRatio
      : (v: Decimal) => v.times(mult);

    const fromBase = typeof toBaseRatio === 'function'
      ? (typeof fromBaseRatio === 'function' ? fromBaseRatio : (v: Decimal) => v)
      : (v: Decimal) => v.dividedBy(mult);

    const def: UnitDefinition = {
      canonical,
      category: categoryKey,
      dimensions,
      multiplier: mult,
      aliases,
      toBase,
      fromBase,
      symbol: canonical,
      name,
    };

    const lowerCanonical = canonical.toLowerCase();
    this.units.set(canonical, def);
    this.exactMap.set(canonical, def);
    this.units.set(lowerCanonical, def);
    this.aliasMap.set(lowerCanonical, canonical);

    for (const a of aliases) {
      this.exactMap.set(a, def);
      this.aliasMap.set(a.toLowerCase(), canonical);
    }

    const cat = this.categories.get(categoryKey);
    if (cat) {
      cat.units.push({ symbol: canonical, name, aliases });
    }
  }

  private registerAll() {
    // ==========================================
    // ELECTRONICS & ELECTROMAGNETISM
    // ==========================================

    // --- VOLTAGE (base: V) [L: 2, M: 1, T: -3, I: -1] ---
    const dimVoltage: DimensionVector = { L: 2, M: 1, T: -3, I: -1, Theta: 0, N: 0, J: 0 };
    this.addCategory('voltage', 'Voltage & Electric Potential', 'Volts, millivolts, kilovolts, microvolts');
    this.register('voltage', 'V', 'Volt', ['v', 'volt', 'volts'], dimVoltage, 1);
    this.register('voltage', 'kV', 'Kilovolt', ['kv', 'kilovolt', 'kilovolts'], dimVoltage, 1e3);
    this.register('voltage', 'MV', 'Megavolt', ['mv_mega', 'megavolt', 'megavolts'], dimVoltage, 1e6);
    this.register('voltage', 'mV', 'Millivolt', ['mv', 'millivolt', 'millivolts'], dimVoltage, 1e-3);
    this.register('voltage', 'uV', 'Microvolt', ['uv', 'µv', 'µV', 'microvolt', 'microvolts'], dimVoltage, 1e-6);
    this.register('voltage', 'nV', 'Nanovolt', ['nv', 'nanovolt', 'nanovolts'], dimVoltage, 1e-9);

    // --- ELECTRIC CURRENT (base: A) [I: 1] ---
    const dimCurrent: DimensionVector = { L: 0, M: 0, T: 0, I: 1, Theta: 0, N: 0, J: 0 };
    this.addCategory('current', 'Electric Current', 'Amperes, milliamps, microamps, kiloamps');
    this.register('current', 'A', 'Ampere', ['a', 'amp', 'amps', 'ampere', 'amperes'], dimCurrent, 1);
    this.register('current', 'kA', 'Kiloampere', ['ka', 'kiloamp', 'kiloampere'], dimCurrent, 1e3);
    this.register('current', 'mA', 'Milliampere', ['ma', 'milliamp', 'milliamps', 'milliampere'], dimCurrent, 1e-3);
    this.register('current', 'uA', 'Microampere', ['ua', 'µa', 'µA', 'microamp', 'microamps', 'microampere'], dimCurrent, 1e-6);
    this.register('current', 'nA', 'Nanoampere', ['na', 'nanoamp', 'nanoamps', 'nanoampere'], dimCurrent, 1e-9);
    this.register('current', 'pA', 'Picoampere', ['pa_curr', 'picoamp', 'picoamps', 'picoampere'], dimCurrent, 1e-12);

    // --- RESISTANCE (base: Ω) [L: 2, M: 1, T: -3, I: -2] ---
    const dimResistance: DimensionVector = { L: 2, M: 1, T: -3, I: -2, Theta: 0, N: 0, J: 0 };
    this.addCategory('resistance', 'Electrical Resistance', 'Ohms, kilo-ohms, mega-ohms, milliohms');
    this.register('resistance', 'Ω', 'Ohm', ['ohm', 'ohms', 'R', 'r'], dimResistance, 1);
    this.register('resistance', 'kΩ', 'Kilo-ohm', ['kohm', 'kohms', 'k_ohm', 'kΩ', 'k'], dimResistance, 1e3);
    this.register('resistance', 'MΩ', 'Mega-ohm', ['mohm', 'mohms', 'megohm', 'megohms', 'M_ohm', 'MΩ', 'meg'], dimResistance, 1e6);
    this.register('resistance', 'GΩ', 'Giga-ohm', ['gohm', 'gigaohm', 'gigaohms', 'GΩ'], dimResistance, 1e9);
    this.register('resistance', 'mΩ', 'Milliohm', ['milliohm', 'milliohms', 'm_ohm', 'mΩ'], dimResistance, 1e-3);
    this.register('resistance', 'uΩ', 'Microohm', ['microohm', 'microohms', 'µΩ', 'µohm'], dimResistance, 1e-6);

    // --- CAPACITANCE (base: F) [L: -2, M: -1, T: 4, I: 2] ---
    const dimCapacitance: DimensionVector = { L: -2, M: -1, T: 4, I: 2, Theta: 0, N: 0, J: 0 };
    this.addCategory('capacitance', 'Capacitance', 'Farads, microfarads, nanofarads, picofarads');
    this.register('capacitance', 'F', 'Farad', ['f', 'farad', 'farads'], dimCapacitance, 1);
    this.register('capacitance', 'mF', 'Millifarad', ['mf', 'millifarad', 'millifarads'], dimCapacitance, 1e-3);
    this.register('capacitance', 'uF', 'Microfarad', ['uf', 'µf', 'µF', 'microfarad', 'microfarads'], dimCapacitance, 1e-6);
    this.register('capacitance', 'nF', 'Nanofarad', ['nf', 'nanofarad', 'nanofarads'], dimCapacitance, 1e-9);
    this.register('capacitance', 'pF', 'Picofarad', ['pf', 'picofarad', 'picofarads'], dimCapacitance, 1e-12);

    // --- INDUCTANCE (base: H) [L: 2, M: 1, T: -2, I: -2] ---
    const dimInductance: DimensionVector = { L: 2, M: 1, T: -2, I: -2, Theta: 0, N: 0, J: 0 };
    this.addCategory('inductance', 'Inductance', 'Henries, millihenries, microhenries, nanohenries');
    this.register('inductance', 'H', 'Henry', ['henry', 'henries'], dimInductance, 1);
    this.register('inductance', 'mH', 'Millihenry', ['mh', 'millihenry', 'millihenries'], dimInductance, 1e-3);
    this.register('inductance', 'uH', 'Microhenry', ['uh', 'µh', 'µH', 'microhenry', 'microhenries'], dimInductance, 1e-6);
    this.register('inductance', 'nH', 'Nanohenry', ['nh', 'nanohenry', 'nanohenries'], dimInductance, 1e-9);

    // --- POWER (base: W) [L: 2, M: 1, T: -3] ---
    const dimPower: DimensionVector = { L: 2, M: 1, T: -3, I: 0, Theta: 0, N: 0, J: 0 };
    this.addCategory('power', 'Power', 'Watts, milliwatts, kilowatts, megawatts, horsepower');
    this.register('power', 'W', 'Watt', ['w', 'watt', 'watts'], dimPower, 1);
    this.register('power', 'kW', 'Kilowatt', ['kw', 'kilowatt', 'kilowatts'], dimPower, 1e3);
    this.register('power', 'MW', 'Megawatt', ['megawatt', 'megawatts'], dimPower, 1e6);
    this.register('power', 'GW', 'Gigawatt', ['gw', 'gigawatt', 'gigawatts'], dimPower, 1e9);
    this.register('power', 'mW', 'Milliwatt', ['mw', 'milliwatt', 'milliwatts'], dimPower, 1e-3);
    this.register('power', 'uW', 'Microwatt', ['uw', 'µw', 'µW', 'microwatt', 'microwatts'], dimPower, 1e-6);
    this.register('power', 'nW', 'Nanowatt', ['nw', 'nanowatt', 'nanowatts'], dimPower, 1e-9);
    this.register('power', 'hp', 'Horsepower', ['horsepower'], dimPower, 745.699872);

    // --- ENERGY / WORK (base: J) [L: 2, M: 1, T: -2] ---
    const dimEnergy: DimensionVector = { L: 2, M: 1, T: -2, I: 0, Theta: 0, N: 0, J: 0 };
    this.addCategory('energy', 'Energy & Work', 'Joules, watt-hours, kilowatt-hours, electronvolts');
    this.register('energy', 'J', 'Joule', ['j', 'joule', 'joules'], dimEnergy, 1);
    this.register('energy', 'kJ', 'Kilojoule', ['kj', 'kilojoule', 'kilojoules'], dimEnergy, 1e3);
    this.register('energy', 'MJ', 'Megajoule', ['mj', 'megajoule', 'megajoules'], dimEnergy, 1e6);
    this.register('energy', 'mJ', 'Millijoule', ['millijoule', 'millijoules'], dimEnergy, 1e-3);
    this.register('energy', 'uJ', 'Microjoule', ['µj', 'µJ', 'microjoule', 'microjoules'], dimEnergy, 1e-6);
    this.register('energy', 'Wh', 'Watt-hour', ['wh', 'watthour', 'watthours'], dimEnergy, 3600);
    this.register('energy', 'kWh', 'Kilowatt-hour', ['kwh', 'kilowatthour', 'kilowatthours'], dimEnergy, 3.6e6);
    this.register('energy', 'MWh', 'Megawatt-hour', ['mwh', 'megawatthour', 'megawatthours'], dimEnergy, 3.6e9);
    this.register('energy', 'GWh', 'Gigawatt-hour', ['gwh', 'gigawatthour', 'gigawatthours'], dimEnergy, 3.6e12);
    this.register('energy', 'eV', 'Electronvolt', ['ev', 'electronvolt', 'electronvolts'], dimEnergy, 1.602176634e-19);
    this.register('energy', 'cal', 'Calorie', ['calorie', 'calories'], dimEnergy, 4.184);
    this.register('energy', 'kcal', 'Kilocalorie', ['kcalorie', 'kilocalories'], dimEnergy, 4184);

    // --- ELECTRIC CHARGE (base: C) [T: 1, I: 1] ---
    const dimCharge: DimensionVector = { L: 0, M: 0, T: 1, I: 1, Theta: 0, N: 0, J: 0 };
    this.addCategory('charge', 'Electric Charge', 'Coulombs, ampere-hours, milliamp-hours');
    this.register('charge', 'C', 'Coulomb', ['coulomb', 'coulombs'], dimCharge, 1);
    this.register('charge', 'mC', 'Millicoulomb', ['mc', 'millicoulomb', 'millicoulombs'], dimCharge, 1e-3);
    this.register('charge', 'uC', 'Microcoulomb', ['uc', 'µc', 'µC', 'microcoulomb', 'microcoulombs'], dimCharge, 1e-6);
    this.register('charge', 'nC', 'Nanocoulomb', ['nc', 'nanocoulomb', 'nanocoulombs'], dimCharge, 1e-9);
    this.register('charge', 'pC', 'Picocoulomb', ['pc', 'picocoulomb', 'picocoulombs'], dimCharge, 1e-12);
    this.register('charge', 'Ah', 'Ampere-hour', ['ah', 'amphour', 'amphours'], dimCharge, 3600);
    this.register('charge', 'mAh', 'Milliampere-hour', ['mah', 'milliamphour', 'milliamphours'], dimCharge, 3.6);
    this.register('charge', 'uAh', 'Microampere-hour', ['uah', 'µah', 'µAh'], dimCharge, 0.0036);

    // --- FREQUENCY (base: Hz) [T: -1] ---
    const dimFrequency: DimensionVector = { L: 0, M: 0, T: -1, I: 0, Theta: 0, N: 0, J: 0 };
    this.addCategory('frequency', 'Frequency', 'Hertz, kilohertz, megahertz, gigahertz');
    this.register('frequency', 'Hz', 'Hertz', ['hz', 'hertz'], dimFrequency, 1);
    this.register('frequency', 'kHz', 'Kilohertz', ['khz', 'kilohertz'], dimFrequency, 1e3);
    this.register('frequency', 'MHz', 'Megahertz', ['mhz', 'megahertz'], dimFrequency, 1e6);
    this.register('frequency', 'GHz', 'Gigahertz', ['ghz', 'gigahertz'], dimFrequency, 1e9);
    this.register('frequency', 'THz', 'Terahertz', ['thz', 'terahertz'], dimFrequency, 1e12);

    // --- CONDUCTANCE (base: S) [L: -2, M: -1, T: 3, I: 2] ---
    const dimConductance: DimensionVector = { L: -2, M: -1, T: 3, I: 2, Theta: 0, N: 0, J: 0 };
    this.addCategory('conductance', 'Electrical Conductance', 'Siemens, millisiemens, microsiemens, mho');
    this.register('conductance', 'S', 'Siemens', ['siemens', 'mho'], dimConductance, 1);
    this.register('conductance', 'mS', 'Millisiemens', ['ms_cond', 'millisiemens'], dimConductance, 1e-3);
    this.register('conductance', 'uS', 'Microsiemens', ['us_cond', 'µs_cond', 'µS', 'microsiemens'], dimConductance, 1e-6);

    // ==========================================
    // STANDARD PHYSICAL & METRIC/IMPERIAL UNITS
    // ==========================================

    // --- LENGTH (base: meter) [L: 1] ---
    const dimLength: DimensionVector = { L: 1, M: 0, T: 0, I: 0, Theta: 0, N: 0, J: 0 };
    this.addCategory('length', 'Length & Distance', 'Meters, kilometers, feet, inches, miles');
    this.register('length', 'm', 'Meter', ['meter', 'meters'], dimLength, 1);
    this.register('length', 'km', 'Kilometer', ['kilometer', 'kilometers'], dimLength, 1000);
    this.register('length', 'cm', 'Centimeter', ['centimeter', 'centimeters'], dimLength, 0.01);
    this.register('length', 'mm', 'Millimeter', ['millimeter', 'millimeters'], dimLength, 0.001);
    this.register('length', 'um', 'Micrometer', ['micrometer', 'micrometers', 'micron', 'µm'], dimLength, 1e-6);
    this.register('length', 'nm', 'Nanometer', ['nanometer', 'nanometers'], dimLength, 1e-9);
    this.register('length', 'in', 'Inch', ['inch', 'inches'], dimLength, 0.0254);
    this.register('length', 'ft', 'Foot', ['foot', 'feet'], dimLength, 0.3048);
    this.register('length', 'yd', 'Yard', ['yard', 'yards'], dimLength, 0.9144);
    this.register('length', 'mi', 'Mile', ['mile', 'miles'], dimLength, 1609.344);
    this.register('length', 'nmi', 'Nautical Mile', ['nauticalmile', 'nauticalmiles'], dimLength, 1852);

    // --- MASS / WEIGHT (base: kg) [M: 1] ---
    const dimMass: DimensionVector = { L: 0, M: 1, T: 0, I: 0, Theta: 0, N: 0, J: 0 };
    this.addCategory('mass', 'Mass & Weight', 'Grams, kilograms, pounds, ounces, tons');
    this.register('mass', 'kg', 'Kilogram', ['kilogram', 'kilograms'], dimMass, 1);
    this.register('mass', 'g', 'Gram', ['gram', 'grams'], dimMass, 0.001);
    this.register('mass', 'mg', 'Milligram', ['milligram', 'milligrams'], dimMass, 1e-6);
    this.register('mass', 'ug', 'Microgram', ['microgram', 'micrograms', 'µg'], dimMass, 1e-9);
    this.register('mass', 'lb', 'Pound', ['lbs', 'pound', 'pounds'], dimMass, 0.45359237);
    this.register('mass', 'oz', 'Ounce', ['ounce', 'ounces'], dimMass, 0.028349523125);
    this.register('mass', 'ton', 'Metric Ton', ['tonne', 'metricton', 'tons'], dimMass, 1000);
    this.register('mass', 'stone', 'Stone', ['st', 'stones'], dimMass, 6.35029318);

    // --- TIME (base: second) [T: 1] ---
    const dimTime: DimensionVector = { L: 0, M: 0, T: 1, I: 0, Theta: 0, N: 0, J: 0 };
    this.addCategory('time', 'Time & Duration', 'Seconds, milliseconds, microseconds, minutes, hours');
    this.register('time', 's', 'Second', ['sec', 'second', 'seconds'], dimTime, 1);
    this.register('time', 'ms', 'Millisecond', ['millisecond', 'milliseconds'], dimTime, 0.001);
    this.register('time', 'us', 'Microsecond', ['microsecond', 'microseconds', 'µs'], dimTime, 1e-6);
    this.register('time', 'ns', 'Nanosecond', ['nanosecond', 'nanoseconds'], dimTime, 1e-9);
    this.register('time', 'ps', 'Picosecond', ['picosecond', 'picoseconds'], dimTime, 1e-12);
    this.register('time', 'min', 'Minute', ['minute', 'minutes'], dimTime, 60);
    this.register('time', 'h', 'Hour', ['hr', 'hrs', 'hour', 'hours'], dimTime, 3600);
    this.register('time', 'd', 'Day', ['day', 'days'], dimTime, 86400);
    this.register('time', 'wk', 'Week', ['week', 'weeks'], dimTime, 604800);
    this.register('time', 'yr', 'Year', ['year', 'years'], dimTime, 31557600);

    // --- TEMPERATURE (base: Kelvin) [Theta: 1] ---
    const dimTemp: DimensionVector = { L: 0, M: 0, T: 0, I: 0, Theta: 1, N: 0, J: 0 };
    this.addCategory('temperature', 'Temperature', 'Celsius, Fahrenheit, Kelvin');
    this.register('temperature', 'k', 'Kelvin', ['kelvin', 'K'], dimTemp, (k: Decimal) => k, (k: Decimal) => k);
    this.register(
      'temperature',
      'c',
      'Celsius',
      ['celsius', 'centigrade', 'degc', '°c', '°C', 'C'],
      dimTemp,
      (c: Decimal) => c.plus(new Decimal('273.15')),
      (k: Decimal) => k.minus(new Decimal('273.15'))
    );
    this.register(
      'temperature',
      'f',
      'Fahrenheit',
      ['fahrenheit', 'degf', '°f', '°F'],
      dimTemp,
      (f: Decimal) => f.minus(32).times(5).dividedBy(9).plus(new Decimal('273.15')),
      (k: Decimal) => k.minus(new Decimal('273.15')).times(9).dividedBy(5).plus(32)
    );

    // --- FORCE (base: N) [L: 1, M: 1, T: -2] ---
    const dimForce: DimensionVector = { L: 1, M: 1, T: -2, I: 0, Theta: 0, N: 0, J: 0 };
    this.addCategory('force', 'Force', 'Newtons, kilonewtons, pound-force');
    this.register('force', 'N', 'Newton', ['newton', 'newtons'], dimForce, 1);
    this.register('force', 'kN', 'Kilonewton', ['kilonewton', 'kilonewtons'], dimForce, 1000);
    this.register('force', 'mN', 'Millinewton', ['millinewton'], dimForce, 1e-3);
    this.register('force', 'lbf', 'Pound-force', ['poundforce'], dimForce, 4.4482216152605);

    // --- PRESSURE (base: Pa) [L: -1, M: 1, T: -2] ---
    const dimPressure: DimensionVector = { L: -1, M: 1, T: -2, I: 0, Theta: 0, N: 0, J: 0 };
    this.addCategory('pressure', 'Pressure', 'Pascals, kilopascals, bar, psi, atmospheres');
    this.register('pressure', 'Pa', 'Pascal', ['pascal', 'pascals'], dimPressure, 1);
    this.register('pressure', 'kPa', 'Kilopascal', ['kpa', 'kilopascal'], dimPressure, 1000);
    this.register('pressure', 'MPa', 'Megapascal', ['mpa', 'megapascal'], dimPressure, 1e6);
    this.register('pressure', 'bar', 'Bar', ['bars'], dimPressure, 100000);
    this.register('pressure', 'mbar', 'Millibar', ['millibar'], dimPressure, 100);
    this.register('pressure', 'psi', 'PSI', ['pounds_per_square_inch'], dimPressure, 6894.757293168);
    this.register('pressure', 'atm', 'Atmosphere', ['atmospheres'], dimPressure, 101325);

    // --- SPEED (base: m/s) [L: 1, T: -1] ---
    const dimSpeed: DimensionVector = { L: 1, M: 0, T: -1, I: 0, Theta: 0, N: 0, J: 0 };
    this.addCategory('speed', 'Speed & Velocity', 'Meters/sec, km/h, mph, knots');
    this.register('speed', 'm/s', 'Meters per second', ['mps', 'm_s'], dimSpeed, 1);
    this.register('speed', 'km/h', 'Kilometers per hour', ['kmh', 'kph', 'km_h'], dimSpeed, 1 / 3.6);
    this.register('speed', 'mph', 'Miles per hour', ['miles_per_hour'], dimSpeed, 0.44704);
    this.register('speed', 'knot', 'Knot', ['knots', 'kn'], dimSpeed, 0.514444444);
    this.register('speed', 'ft/s', 'Feet per second', ['fps', 'ft_s'], dimSpeed, 0.3048);

    // --- AREA (base: m^2) [L: 2] ---
    const dimArea: DimensionVector = { L: 2, M: 0, T: 0, I: 0, Theta: 0, N: 0, J: 0 };
    this.addCategory('area', 'Area', 'Square meters, feet, acres, hectares');
    this.register('area', 'm2', 'Square Meter', ['sqm', 'sq_meter', 'sq_meters', 'm^2', 'm²'], dimArea, 1);
    this.register('area', 'km2', 'Square Kilometer', ['sqkm', 'sq_km', 'km^2', 'km²'], dimArea, 1e6);
    this.register('area', 'cm2', 'Square Centimeter', ['sqcm', 'cm^2', 'cm²'], dimArea, 0.0001);
    this.register('area', 'ft2', 'Square Foot', ['sqft', 'sq_foot', 'sq_feet', 'ft^2'], dimArea, 0.09290304);
    this.register('area', 'yd2', 'Square Yard', ['sqyd', 'sq_yard', 'yd^2'], dimArea, 0.83612736);
    this.register('area', 'acre', 'Acre', ['acres'], dimArea, 4046.8564224);
    this.register('area', 'ha', 'Hectare', ['hectare', 'hectares'], dimArea, 10000);

    // --- VOLUME (base: liter) [L: 3] ---
    const dimVolume: DimensionVector = { L: 3, M: 0, T: 0, I: 0, Theta: 0, N: 0, J: 0 };
    this.addCategory('volume', 'Volume & Fluid', 'Liters, milliliters, cubic meters, gallons');
    this.register('volume', 'l', 'Liter', ['liter', 'liters', 'litre', 'litres', 'L'], dimVolume, 0.001);
    this.register('volume', 'ml', 'Milliliter', ['milliliter', 'milliliters', 'cc', 'mL'], dimVolume, 1e-6);
    this.register('volume', 'm3', 'Cubic Meter', ['cum', 'm^3', 'm³'], dimVolume, 1);
    this.register('volume', 'gal', 'US Gallon', ['gallon', 'gallons'], dimVolume, 0.003785411784);
    this.register('volume', 'qt', 'US Quart', ['quart', 'quarts'], dimVolume, 0.000946352946);
    this.register('volume', 'pt', 'US Pint', ['pint', 'pints'], dimVolume, 0.000473176473);
    this.register('volume', 'cup', 'US Cup', ['cups'], dimVolume, 0.0002365882365);
    this.register('volume', 'floz', 'Fluid Ounce', ['fluidounce', 'fl_oz'], dimVolume, 0.0000295735295625);

    // --- DATA / DIGITAL STORAGE (Dimensionless) ---
    this.addCategory('data', 'Digital Data', 'Bits, bytes, decimal & binary multiples');
    this.register('data', 'b', 'Bit', ['bit', 'bits'], DIMENSIONLESS, 0.125);
    this.register('data', 'B', 'Byte', ['byte', 'bytes'], DIMENSIONLESS, 1);
    this.register('data', 'KB', 'Kilobyte', ['kilobyte', 'kilobytes'], DIMENSIONLESS, 1000);
    this.register('data', 'MB', 'Megabyte', ['megabyte', 'megabytes'], DIMENSIONLESS, 1e6);
    this.register('data', 'GB', 'Gigabyte', ['gigabyte', 'gigabytes'], DIMENSIONLESS, 1e9);
    this.register('data', 'TB', 'Terabyte', ['terabyte', 'terabytes'], DIMENSIONLESS, 1e12);
    this.register('data', 'PB', 'Petabyte', ['petabyte', 'petabytes'], DIMENSIONLESS, 1e15);
    this.register('data', 'KiB', 'Kibibyte', ['kibibyte', 'kibibytes'], DIMENSIONLESS, 1024);
    this.register('data', 'MiB', 'Mebibyte', ['mebibyte', 'mebibytes'], DIMENSIONLESS, 1048576);
    this.register('data', 'GiB', 'Gibibyte', ['gibibyte', 'gibibytes'], DIMENSIONLESS, 1073741824);
    this.register('data', 'TiB', 'Tebibyte', ['tebibyte', 'tebibytes'], DIMENSIONLESS, 1099511627776);
  }

  public resolveUnit(unitStr: string): UnitDefinition | null {
    const trimmed = unitStr.trim();
    // 1. Try exact case match first
    if (this.exactMap.has(trimmed)) {
      return this.exactMap.get(trimmed)!;
    }
    // 2. Try lower-case match
    const lower = trimmed.toLowerCase();
    const canonical = this.aliasMap.get(lower);
    if (!canonical) return null;
    return this.units.get(canonical) || null;
  }

  public isUnit(unitStr: string): boolean {
    return this.resolveUnit(unitStr) !== null;
  }

  public convert(
    val: Decimal,
    fromUnitStr: string,
    toUnitStr: string
  ): { result: Decimal; fromUnit: UnitDefinition; toUnit: UnitDefinition } {
    const fromUnit = this.resolveUnit(fromUnitStr);
    const toUnit = this.resolveUnit(toUnitStr);

    if (!fromUnit) {
      throw new Error(`Unknown unit: "${fromUnitStr}"`);
    }
    if (!toUnit) {
      throw new Error(`Unknown unit: "${toUnitStr}"`);
    }

    // Check dimensional compatibility
    const fromDim = fromUnit.dimensions;
    const toDim = toUnit.dimensions;

    const areEqual =
      fromDim.L === toDim.L &&
      fromDim.M === toDim.M &&
      fromDim.T === toDim.T &&
      fromDim.I === toDim.I &&
      fromDim.Theta === toDim.Theta &&
      fromDim.N === toDim.N &&
      fromDim.J === toDim.J;

    if (!areEqual && fromUnit.category !== toUnit.category) {
      throw new Error(
        `Cannot convert between incompatible dimensions: ${fromUnit.name} (${fromUnit.symbol}) and ${toUnit.name} (${toUnit.symbol})`
      );
    }

    const baseVal = fromUnit.toBase(val);
    const converted = toUnit.fromBase(baseVal);
    return { result: converted, fromUnit, toUnit };
  }

  public getAllCategories(): UnitCategoryInfo[] {
    return Array.from(this.categories.values());
  }

  public getUnitNames(): string[] {
    return Array.from(this.units.keys());
  }

  public getAllUnitSymbolsAndAliases(): string[] {
    return Array.from(this.aliasMap.keys());
  }
}

export const unitRegistry = new UnitRegistry();
