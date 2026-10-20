package com.example.gscalc.engine

import java.math.BigDecimal
import java.math.MathContext
import java.math.RoundingMode
import java.text.DecimalFormat

data class DimensionVector(
    val L: Int = 0,     // Length (meter, m)
    val M: Int = 0,     // Mass (kilogram, kg)
    val T: Int = 0,     // Time (second, s)
    val I: Int = 0,     // Electric current (ampere, A)
    val Theta: Int = 0, // Thermodynamic temperature (kelvin, K)
    val N: Int = 0,     // Amount of substance (mole, mol)
    val J: Int = 0      // Luminous intensity (candela, cd)
) {
    val isDimensionless: Boolean
        get() = L == 0 && M == 0 && T == 0 && I == 0 && Theta == 0 && N == 0 && J == 0

    operator fun plus(other: DimensionVector) = DimensionVector(
        L = L + other.L,
        M = M + other.M,
        T = T + other.T,
        I = I + other.I,
        Theta = Theta + other.Theta,
        N = N + other.N,
        J = J + other.J
    )

    operator fun minus(other: DimensionVector) = DimensionVector(
        L = L - other.L,
        M = M - other.M,
        T = T - other.T,
        I = I - other.I,
        Theta = Theta - other.Theta,
        N = N - other.N,
        J = J - other.J
    )

    operator fun times(power: Int) = DimensionVector(
        L = L * power,
        M = M * power,
        T = T * power,
        I = I * power,
        Theta = Theta * power,
        N = N * power,
        J = J * power
    )
}

val DIMENSIONLESS = DimensionVector()

data class PhysicalQuantityInfo(
    val name: String,
    val baseUnit: String,
    val symbol: String,
    val contextDescription: String? = null
)

object KnownDimensions {
    private val map = mapOf(
        DimensionVector(L = 0, M = 0, T = 1, I = 1) to PhysicalQuantityInfo("Electric charge", "coulomb", "C", "Electric charge (Q = I × t)"),
        DimensionVector(L = 2, M = 1, T = -3, I = -1) to PhysicalQuantityInfo("Electric potential", "volt", "V", "Electric potential (V = I × R)"),
        DimensionVector(L = 0, M = 0, T = 0, I = 1) to PhysicalQuantityInfo("Electric current", "ampere", "A", "Electric current (I = V / R)"),
        DimensionVector(L = 2, M = 1, T = -3, I = -2) to PhysicalQuantityInfo("Resistance", "ohm", "Ω", "Resistance (R = V / I)"),
        DimensionVector(L = -2, M = -1, T = 4, I = 2) to PhysicalQuantityInfo("Capacitance", "farad", "F", "Capacitance (C = Q / V)"),
        DimensionVector(L = 2, M = 1, T = -2, I = -2) to PhysicalQuantityInfo("Inductance", "henry", "H", "Inductance (L = V / (dI/dt))"),
        DimensionVector(L = 2, M = 1, T = -3, I = 0) to PhysicalQuantityInfo("Power", "watt", "W", "Electrical power (P = V × I)"),
        DimensionVector(L = 2, M = 1, T = -2, I = 0) to PhysicalQuantityInfo("Energy", "joule", "J", "Energy (E = P × t)"),
        DimensionVector(L = 0, M = 0, T = -1, I = 0) to PhysicalQuantityInfo("Frequency", "hertz", "Hz", "Frequency (f = 1 / T)"),
        DimensionVector(L = 0, M = 0, T = 1, I = 0) to PhysicalQuantityInfo("Time", "second", "s", "Time constant (τ)"),
        DimensionVector(L = -1, M = 1, T = -2, I = 0) to PhysicalQuantityInfo("Pressure", "pascal", "Pa", "Pressure (P = F / A)"),
        DimensionVector(L = 1, M = 1, T = -2, I = 0) to PhysicalQuantityInfo("Force", "newton", "N", "Force (F = m × a)"),
        DimensionVector(L = 1, M = 0, T = 0, I = 0) to PhysicalQuantityInfo("Length", "meter", "m"),
        DimensionVector(L = 0, M = 1, T = 0, I = 0) to PhysicalQuantityInfo("Mass", "kilogram", "kg"),
        DimensionVector(L = 1, M = 0, T = -1, I = 0) to PhysicalQuantityInfo("Velocity", "m/s", "m/s")
    )

    fun get(dim: DimensionVector): PhysicalQuantityInfo? = map[dim]
}

data class SIPrefix(val symbol: String, val power: Int, val factor: BigDecimal)

val SI_PREFIXES = listOf(
    SIPrefix("T", 12, BigDecimal("1e12")),
    SIPrefix("G", 9, BigDecimal("1e9")),
    SIPrefix("M", 6, BigDecimal("1e6")),
    SIPrefix("k", 3, BigDecimal("1e3")),
    SIPrefix("", 0, BigDecimal("1")),
    SIPrefix("m", -3, BigDecimal("1e-3")),
    SIPrefix("µ", -6, BigDecimal("1e-6")),
    SIPrefix("n", -9, BigDecimal("1e-9")),
    SIPrefix("p", -12, BigDecimal("1e-12")),
    SIPrefix("f", -15, BigDecimal("1e-15"))
)

data class FormattedSIResult(
    val display: String,
    val scaledValue: BigDecimal,
    val unitWithPrefix: String
)

fun formatWithBestSIPrefix(
    valInBase: BigDecimal,
    baseSymbol: String,
    preferredUnit: String? = null,
    decimalPlaces: Int = 6
): FormattedSIResult {
    if (valInBase.compareTo(BigDecimal.ZERO) == 0) {
        return FormattedSIResult("0 $baseSymbol", BigDecimal.ZERO, baseSymbol)
    }

    val mc = MathContext(32, RoundingMode.HALF_UP)

    // Energy: Wh, kWh, MWh
    if (baseSymbol == "J" && (preferredUnit == "h" || preferredUnit == "Wh" || preferredUnit == "kWh")) {
        val whVal = valInBase.divide(BigDecimal("3600"), mc)
        val absWh = whVal.abs()
        val (scaled, unit) = when {
            absWh >= BigDecimal("1e6") -> Pair(whVal.divide(BigDecimal("1e6"), mc), "MWh")
            absWh >= BigDecimal("1000") -> Pair(whVal.divide(BigDecimal("1000"), mc), "kWh")
            else -> Pair(whVal, "Wh")
        }
        val cleanStr = cleanNumberFormat(scaled, decimalPlaces)
        return FormattedSIResult("$cleanStr $unit", scaled, unit)
    }

    // Time: >= 1 s does not use prefixes
    if (baseSymbol == "s" && valInBase.abs() >= BigDecimal.ONE) {
        val cleanStr = cleanNumberFormat(valInBase, decimalPlaces)
        return FormattedSIResult("$cleanStr s", valInBase, "s")
    }

    val absVal = valInBase.abs()
    var chosenPrefix = SI_PREFIXES.first { it.power == 0 }

    for (p in SI_PREFIXES) {
        if (p.power == 0) continue
        if (p.power > 0 && absVal >= p.factor) {
            chosenPrefix = p
            break
        }
        if (p.power < 0 && absVal < BigDecimal.TEN.pow(p.power + 3, mc)) {
            chosenPrefix = p
        }
    }

    if (absVal >= BigDecimal("0.1") && absVal < BigDecimal("1000")) {
        chosenPrefix = SI_PREFIXES.first { it.power == 0 }
    }

    val scaled = valInBase.divide(chosenPrefix.factor, mc)
    val numStr = cleanNumberFormat(scaled, decimalPlaces)
    val unitWithPrefix = "${chosenPrefix.symbol}$baseSymbol"

    return FormattedSIResult("$numStr $unitWithPrefix", scaled, unitWithPrefix)
}

fun cleanNumberFormat(v: BigDecimal, decimalPlaces: Int = 6): String {
    val rounded = v.setScale(decimalPlaces, RoundingMode.HALF_UP).stripTrailingZeros()
    return rounded.toPlainString()
}

fun detectPhysicalContext(
    op: String,
    left: DimensionVector,
    right: DimensionVector,
    result: DimensionVector
): String? {
    val dimCap = DimensionVector(L = -2, M = -1, T = 4, I = 2)
    val dimVolt = DimensionVector(L = 2, M = 1, T = -3, I = -1)
    val dimCurr = DimensionVector(L = 0, M = 0, T = 0, I = 1)
    val dimRes = DimensionVector(L = 2, M = 1, T = -3, I = -2)
    val dimPwr = DimensionVector(L = 2, M = 1, T = -3, I = 0)
    val dimTime = DimensionVector(L = 0, M = 0, T = 1, I = 0)
    val dimInd = DimensionVector(L = 2, M = 1, T = -2, I = -2)

    if (op == "*") {
        if ((left == dimCap && right == dimVolt) || (left == dimVolt && right == dimCap)) {
            return "Electric charge (Q = C × V)"
        }
        if ((left == dimVolt && right == dimCurr) || (left == dimCurr && right == dimVolt)) {
            return "Electrical power (P = V × I)"
        }
        if ((left == dimCurr && right == dimRes) || (left == dimRes && right == dimCurr)) {
            return "Voltage (V = I × R)"
        }
        if ((left == dimPwr && right == dimTime) || (left == dimTime && right == dimPwr)) {
            return "Energy (E = P × t)"
        }
        if ((left == dimRes && right == dimCap) || (left == dimCap && right == dimRes)) {
            return "RC time constant (τ = R × C)"
        }
        if ((left == dimCurr && right == dimTime) || (left == dimTime && right == dimCurr)) {
            return "Electric charge (Q = I × t)"
        }
    }

    if (op == "/") {
        if (left == dimVolt && right == dimCurr) {
            return "Resistance (R = V / I)"
        }
        if (left == dimVolt && right == dimRes) {
            return "Electric current (I = V / R)"
        }
        if (left == dimPwr && right == dimVolt) {
            return "Electric current (I = P / V)"
        }
        if (left == dimPwr && right == dimCurr) {
            return "Voltage (V = P / I)"
        }
        if (left == dimInd && right == dimRes) {
            return "RL time constant (τ = L / R)"
        }
    }

    return KnownDimensions.get(result)?.contextDescription
}
