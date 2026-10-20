package com.example.gscalc.engine

import java.math.BigDecimal
import java.math.MathContext
import java.math.RoundingMode

data class UnitDefinition(
    val canonical: String,
    val category: String,
    val dimensions: DimensionVector,
    val multiplier: BigDecimal,
    val symbol: String,
    val name: String,
    val aliases: List<String> = emptyList()
) {
    private val mc = MathContext(32, RoundingMode.HALF_UP)

    fun toBase(value: BigDecimal): BigDecimal = value.multiply(multiplier, mc)
    fun fromBase(value: BigDecimal): BigDecimal = value.divide(multiplier, mc)
}

object UnitRegistry {
    private val exactMap = mutableMapOf<String, UnitDefinition>()
    private val unitMap = mutableMapOf<String, UnitDefinition>()
    private val allSymbols = mutableListOf<String>()

    init {
        registerAll()
    }

    private fun reg(
        category: String,
        canonical: String,
        symbol: String,
        name: String,
        multiplier: BigDecimal,
        dim: DimensionVector,
        vararg aliases: String
    ) {
        val def = UnitDefinition(
            canonical = canonical,
            category = category,
            dimensions = dim,
            multiplier = multiplier,
            symbol = symbol,
            name = name,
            aliases = aliases.toList()
        )
        exactMap[canonical] = def
        exactMap[symbol] = def
        unitMap[canonical.lowercase()] = def
        unitMap[symbol.lowercase()] = def
        if (!allSymbols.contains(symbol)) allSymbols.add(symbol)

        for (a in aliases) {
            exactMap[a] = def
            unitMap[a.lowercase()] = def
            if (!allSymbols.contains(a)) allSymbols.add(a)
        }
    }

    private fun registerAll() {
        val mc = MathContext(32, RoundingMode.HALF_UP)

        // Dimensions
        val dimVoltage = DimensionVector(L = 2, M = 1, T = -3, I = -1)
        val dimCurrent = DimensionVector(L = 0, M = 0, T = 0, I = 1)
        val dimResistance = DimensionVector(L = 2, M = 1, T = -3, I = -2)
        val dimCapacitance = DimensionVector(L = -2, M = -1, T = 4, I = 2)
        val dimInductance = DimensionVector(L = 2, M = 1, T = -2, I = -2)
        val dimPower = DimensionVector(L = 2, M = 1, T = -3, I = 0)
        val dimEnergy = DimensionVector(L = 2, M = 1, T = -2, I = 0)
        val dimCharge = DimensionVector(L = 0, M = 0, T = 1, I = 1)
        val dimTime = DimensionVector(L = 0, M = 0, T = 1, I = 0)
        val dimFreq = DimensionVector(L = 0, M = 0, T = -1, I = 0)
        val dimLength = DimensionVector(L = 1, M = 0, T = 0, I = 0)
        val dimMass = DimensionVector(L = 0, M = 1, T = 0, I = 0)
        val dimPressure = DimensionVector(L = -1, M = 1, T = -2, I = 0)
        val dimData = DIMENSIONLESS

        // Voltage
        reg("voltage", "V", "V", "Volt", BigDecimal.ONE, dimVoltage, "volt", "volts")
        reg("voltage", "kV", "kV", "Kilovolt", BigDecimal("1000"), dimVoltage)
        reg("voltage", "mV", "mV", "Millivolt", BigDecimal("1e-3"), dimVoltage)
        reg("voltage", "uV", "µV", "Microvolt", BigDecimal("1e-6"), dimVoltage, "uV")

        // Current
        reg("current", "A", "A", "Ampere", BigDecimal.ONE, dimCurrent, "amp", "amps", "ampere")
        reg("current", "mA", "mA", "Milliampere", BigDecimal("1e-3"), dimCurrent, "milliamp")
        reg("current", "uA", "µA", "Microampere", BigDecimal("1e-6"), dimCurrent, "uA", "microamp")
        reg("current", "nA", "nA", "Nanoampere", BigDecimal("1e-9"), dimCurrent)
        reg("current", "kA", "kA", "Kiloampere", BigDecimal("1000"), dimCurrent)

        // Resistance
        reg("resistance", "Ω", "Ω", "Ohm", BigDecimal.ONE, dimResistance, "ohm", "ohms")
        reg("resistance", "kΩ", "kΩ", "Kiloohm", BigDecimal("1000"), dimResistance, "kohm", "kohms", "kOhm")
        reg("resistance", "MΩ", "MΩ", "Megaohm", BigDecimal("1e6"), dimResistance, "Mohm", "megohm", "MOhm")
        reg("resistance", "mΩ", "mΩ", "Milliohm", BigDecimal("1e-3"), dimResistance, "mohm")
        reg("resistance", "GΩ", "GΩ", "Gigaohm", BigDecimal("1e9"), dimResistance, "Gohm")

        // Capacitance
        reg("capacitance", "F", "F", "Farad", BigDecimal.ONE, dimCapacitance, "farad")
        reg("capacitance", "mF", "mF", "Millifarad", BigDecimal("1e-3"), dimCapacitance)
        reg("capacitance", "uF", "µF", "Microfarad", BigDecimal("1e-6"), dimCapacitance, "uF")
        reg("capacitance", "nF", "nF", "Nanofarad", BigDecimal("1e-9"), dimCapacitance)
        reg("capacitance", "pF", "pF", "Picofarad", BigDecimal("1e-12"), dimCapacitance)

        // Inductance
        reg("inductance", "H", "H", "Henry", BigDecimal.ONE, dimInductance, "henry")
        reg("inductance", "mH", "mH", "Millihenry", BigDecimal("1e-3"), dimInductance)
        reg("inductance", "uH", "µH", "Microhenry", BigDecimal("1e-6"), dimInductance, "uH")
        reg("inductance", "nH", "nH", "Nanohenry", BigDecimal("1e-9"), dimInductance)

        // Power
        reg("power", "W", "W", "Watt", BigDecimal.ONE, dimPower, "watt", "watts")
        reg("power", "kW", "kW", "Kilowatt", BigDecimal("1000"), dimPower)
        reg("power", "mW", "mW", "Milliwatt", BigDecimal("1e-3"), dimPower)
        reg("power", "MW", "MW", "Megawatt", BigDecimal("1e6"), dimPower)
        reg("power", "hp", "hp", "Horsepower", BigDecimal("745.699872"), dimPower)

        // Energy
        reg("energy", "J", "J", "Joule", BigDecimal.ONE, dimEnergy, "joule", "joules")
        reg("energy", "kJ", "kJ", "Kilojoule", BigDecimal("1000"), dimEnergy)
        reg("energy", "MJ", "MJ", "Megajoule", BigDecimal("1e6"), dimEnergy)
        reg("energy", "Wh", "Wh", "Watt-hour", BigDecimal("3600"), dimEnergy)
        reg("energy", "kWh", "kWh", "Kilowatt-hour", BigDecimal("3.6e6"), dimEnergy)
        reg("energy", "MWh", "MWh", "Megawatt-hour", BigDecimal("3.6e9"), dimEnergy)
        reg("energy", "cal", "cal", "Calorie", BigDecimal("4.184"), dimEnergy)
        reg("energy", "kcal", "kcal", "Kilocalorie", BigDecimal("4184"), dimEnergy)

        // Charge
        reg("charge", "C", "C", "Coulomb", BigDecimal.ONE, dimCharge, "coulomb")
        reg("charge", "mC", "mC", "Millicoulomb", BigDecimal("1e-3"), dimCharge)
        reg("charge", "uC", "µC", "Microcoulomb", BigDecimal("1e-6"), dimCharge, "uC")
        reg("charge", "nC", "nC", "Nanocoulomb", BigDecimal("1e-9"), dimCharge)
        reg("charge", "pC", "pC", "Picocoulomb", BigDecimal("1e-12"), dimCharge)
        reg("charge", "Ah", "Ah", "Ampere-hour", BigDecimal("3600"), dimCharge)
        reg("charge", "mAh", "mAh", "Milliampere-hour", BigDecimal("3.6"), dimCharge)

        // Frequency
        reg("frequency", "Hz", "Hz", "Hertz", BigDecimal.ONE, dimFreq, "hertz")
        reg("frequency", "kHz", "kHz", "Kilohertz", BigDecimal("1000"), dimFreq)
        reg("frequency", "MHz", "MHz", "Megahertz", BigDecimal("1e6"), dimFreq)
        reg("frequency", "GHz", "GHz", "Gigahertz", BigDecimal("1e9"), dimFreq)

        // Time
        reg("time", "s", "s", "Second", BigDecimal.ONE, dimTime, "sec", "seconds", "second")
        reg("time", "ms", "ms", "Millisecond", BigDecimal("1e-3"), dimTime)
        reg("time", "us", "µs", "Microsecond", BigDecimal("1e-6"), dimTime, "uS", "us")
        reg("time", "ns", "ns", "Nanosecond", BigDecimal("1e-9"), dimTime)
        reg("time", "min", "min", "Minute", BigDecimal("60"), dimTime, "mins", "minute")
        reg("time", "h", "h", "Hour", BigDecimal("3600"), dimTime, "hr", "hrs", "hours")
        reg("time", "d", "d", "Day", BigDecimal("86400"), dimTime, "days", "day")

        // Pressure
        reg("pressure", "Pa", "Pa", "Pascal", BigDecimal.ONE, dimPressure, "pascal")
        reg("pressure", "kPa", "kPa", "Kilopascal", BigDecimal("1000"), dimPressure)
        reg("pressure", "bar", "bar", "Bar", BigDecimal("100000"), dimPressure, "bars")
        reg("pressure", "mbar", "mbar", "Millibar", BigDecimal("100"), dimPressure)
        reg("pressure", "psi", "psi", "Pounds per square inch", BigDecimal("6894.75729"), dimPressure)
        reg("pressure", "atm", "atm", "Standard atmosphere", BigDecimal("101325"), dimPressure)

        // Length
        reg("length", "m", "m", "Meter", BigDecimal.ONE, dimLength, "meter", "meters")
        reg("length", "km", "km", "Kilometer", BigDecimal("1000"), dimLength)
        reg("length", "cm", "cm", "Centimeter", BigDecimal("0.01"), dimLength)
        reg("length", "mm", "mm", "Millimeter", BigDecimal("0.001"), dimLength)
        reg("length", "in", "in", "Inch", BigDecimal("0.0254"), dimLength, "inch", "inches")
        reg("length", "ft", "ft", "Foot", BigDecimal("0.3048"), dimLength, "feet", "foot")
        reg("length", "mi", "mi", "Mile", BigDecimal("1609.344"), dimLength, "miles")

        // Mass
        reg("mass", "kg", "kg", "Kilogram", BigDecimal.ONE, dimMass, "kilogram", "kilo")
        reg("mass", "g", "g", "Gram", BigDecimal("0.001"), dimMass, "gram", "grams")
        reg("mass", "mg", "mg", "Milligram", BigDecimal("1e-6"), dimMass)
        reg("mass", "lb", "lb", "Pound", BigDecimal("0.45359237"), dimMass, "lbs", "pound")
        reg("mass", "oz", "oz", "Ounce", BigDecimal("0.028349523125"), dimMass)

        // Data Storage
        reg("data", "B", "B", "Byte", BigDecimal.ONE, dimData, "byte", "bytes")
        reg("data", "bit", "bit", "Bit", BigDecimal("0.125"), dimData, "bits")
        reg("data", "KB", "KB", "Kilobyte", BigDecimal("1000"), dimData, "kB")
        reg("data", "MB", "MB", "Megabyte", BigDecimal("1e6"), dimData)
        reg("data", "GB", "GB", "Gigabyte", BigDecimal("1e9"), dimData)
        reg("data", "TB", "TB", "Terabyte", BigDecimal("1e12"), dimData)
        reg("data", "Kb", "Kb", "Kilobit", BigDecimal("125"), dimData)
        reg("data", "Mb", "Mb", "Megabit", BigDecimal("125000"), dimData)
        reg("data", "Gb", "Gb", "Gigabit", BigDecimal("125000000"), dimData)
        reg("data", "MiB", "MiB", "Mebibyte", BigDecimal("1048576"), dimData)
        reg("data", "GiB", "GiB", "Gibibyte", BigDecimal("1073741824"), dimData)
    }

    fun isUnit(sym: String): Boolean = exactMap.containsKey(sym) || unitMap.containsKey(sym.lowercase())

    fun resolveUnit(sym: String): UnitDefinition? {
        val trimmed = sym.trim()
        if (exactMap.containsKey(trimmed)) {
            return exactMap[trimmed]
        }
        return unitMap[trimmed.lowercase()]
    }

    fun getAllSymbols(): List<String> = allSymbols
}
