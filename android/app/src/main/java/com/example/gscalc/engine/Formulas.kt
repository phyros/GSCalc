package com.example.gscalc.engine

import java.math.BigDecimal
import java.math.MathContext
import java.math.RoundingMode
import kotlin.math.abs

data class FormulaVariable(
    val symbol: String,
    val label: String
)

data class FormulaDefinition(
    val id: String,
    val name: String,
    val category: String,
    val rawFormula: String,
    val leftSide: String,
    val rightSide: String,
    val description: String,
    val isBuiltin: Boolean = true,
    val variables: List<FormulaVariable> = emptyList()
)

data class FormulaSolveResult(
    val targetVar: String,
    val result: BigDecimal,
    val formattedResult: String,
    val inputsStr: String,
    val substitutedFormula: String,
    val summaryLines: List<String>
)

object FormulaLibrary {
    val BUILTIN_FORMULAS = listOf(
        // Electronics
        FormulaDefinition(
            id = "elec-ohms-law",
            name = "Ohm's Law",
            category = "Electronics",
            rawFormula = "V = I * R",
            leftSide = "V",
            rightSide = "I * R",
            description = "Calculates relationship between voltage, current, and resistance",
            variables = listOf(
                FormulaVariable("V", "Voltage (Volts)"),
                FormulaVariable("I", "Current (Amperes)"),
                FormulaVariable("R", "Resistance (Ohms)")
            )
        ),
        FormulaDefinition(
            id = "elec-power",
            name = "Electric Power",
            category = "Electronics",
            rawFormula = "P = V * I",
            leftSide = "P",
            rightSide = "V * I",
            description = "Electric power in watts from voltage and current",
            variables = listOf(
                FormulaVariable("P", "Power (Watts)"),
                FormulaVariable("V", "Voltage (Volts)"),
                FormulaVariable("I", "Current (Amperes)")
            )
        ),
        FormulaDefinition(
            id = "elec-joule-law",
            name = "Joule's Power Dissipation",
            category = "Electronics",
            rawFormula = "P = (I^2) * R",
            leftSide = "P",
            rightSide = "(I^2) * R",
            description = "Power dissipated as heat across a resistive element",
            variables = listOf(
                FormulaVariable("P", "Power Dissipated (Watts)"),
                FormulaVariable("I", "Current (Amperes)"),
                FormulaVariable("R", "Resistance (Ohms)")
            )
        ),
        FormulaDefinition(
            id = "elec-capacitive-reactance",
            name = "Capacitive Reactance",
            category = "Electronics",
            rawFormula = "Xc = 1 / (2 * pi * f * C)",
            leftSide = "Xc",
            rightSide = "1 / (2 * pi * f * C)",
            description = "Opposition to alternating current through a capacitor",
            variables = listOf(
                FormulaVariable("Xc", "Reactance (Ohms)"),
                FormulaVariable("f", "Frequency (Hz)"),
                FormulaVariable("C", "Capacitance (Farads)")
            )
        ),
        FormulaDefinition(
            id = "elec-parallel-resistors",
            name = "Parallel Resistors",
            category = "Electronics",
            rawFormula = "Req = (R1 * R2) / (R1 + R2)",
            leftSide = "Req",
            rightSide = "(R1 * R2) / (R1 + R2)",
            description = "Equivalent resistance of two resistors connected in parallel",
            variables = listOf(
                FormulaVariable("Req", "Equivalent Resistance (Ohms)"),
                FormulaVariable("R1", "Resistor 1 (Ohms)"),
                FormulaVariable("R2", "Resistor 2 (Ohms)")
            )
        ),

        // Finance
        FormulaDefinition(
            id = "fin-simple-interest",
            name = "Simple Interest",
            category = "Finance",
            rawFormula = "I = P * r * t",
            leftSide = "I",
            rightSide = "P * r * t",
            description = "Calculates total interest accumulated over a period",
            variables = listOf(
                FormulaVariable("I", "Total Interest"),
                FormulaVariable("P", "Principal Initial Amount"),
                FormulaVariable("r", "Annual Rate (e.g. 0.05 for 5%)"),
                FormulaVariable("t", "Time (Years)")
            )
        ),
        FormulaDefinition(
            id = "fin-compound-amount",
            name = "Compound Amount",
            category = "Finance",
            rawFormula = "A = P * (1 + r)^t",
            leftSide = "A",
            rightSide = "P * (1 + r)^t",
            description = "Future compound value of an investment or loan",
            variables = listOf(
                FormulaVariable("A", "Future Value Amount"),
                FormulaVariable("P", "Principal Amount"),
                FormulaVariable("r", "Rate per period (e.g. 0.08)"),
                FormulaVariable("t", "Number of periods (Years)")
            )
        ),
        FormulaDefinition(
            id = "fin-profit-margin",
            name = "Profit Margin",
            category = "Finance",
            rawFormula = "M = ((R - C) / R) * 100",
            leftSide = "M",
            rightSide = "((R - C) / R) * 100",
            description = "Percentage of revenue remaining after covering costs",
            variables = listOf(
                FormulaVariable("M", "Profit Margin (%)"),
                FormulaVariable("R", "Total Revenue"),
                FormulaVariable("C", "Total Cost")
            )
        ),
        FormulaDefinition(
            id = "fin-breakeven",
            name = "Break-Even Units",
            category = "Finance",
            rawFormula = "BE = FC / (P - VC)",
            leftSide = "BE",
            rightSide = "FC / (P - VC)",
            description = "Number of units needed to cover total costs",
            variables = listOf(
                FormulaVariable("BE", "Break-Even Volume (Units)"),
                FormulaVariable("FC", "Fixed Costs"),
                FormulaVariable("P", "Price per Unit"),
                FormulaVariable("VC", "Variable Cost per Unit")
            )
        ),

        // Geometry
        FormulaDefinition(
            id = "geom-circle-area",
            name = "Circle Area",
            category = "Geometry",
            rawFormula = "A = pi * (r^2)",
            leftSide = "A",
            rightSide = "pi * (r^2)",
            description = "Calculates the area of a circle from its radius",
            variables = listOf(
                FormulaVariable("A", "Area"),
                FormulaVariable("r", "Radius")
            )
        ),
        FormulaDefinition(
            id = "geom-cylinder-volume",
            name = "Cylinder Volume",
            category = "Geometry",
            rawFormula = "V = pi * (r^2) * h",
            leftSide = "V",
            rightSide = "pi * (r^2) * h",
            description = "Volume enclosed by a right circular cylinder",
            variables = listOf(
                FormulaVariable("V", "Volume"),
                FormulaVariable("r", "Radius"),
                FormulaVariable("h", "Height")
            )
        ),
        FormulaDefinition(
            id = "geom-pythagoras",
            name = "Pythagorean Hypotenuse",
            category = "Geometry",
            rawFormula = "c = sqrt((a^2) + (b^2))",
            leftSide = "c",
            rightSide = "sqrt((a^2) + (b^2))",
            description = "Hypotenuse length of a right-angled triangle",
            variables = listOf(
                FormulaVariable("c", "Hypotenuse (c)"),
                FormulaVariable("a", "Side A"),
                FormulaVariable("b", "Side B")
            )
        ),
        FormulaDefinition(
            id = "geom-sphere-volume",
            name = "Sphere Volume",
            category = "Geometry",
            rawFormula = "V = (4 / 3) * pi * (r^3)",
            leftSide = "V",
            rightSide = "(4 / 3) * pi * (r^3)",
            description = "Total volume contained inside a spherical shape",
            variables = listOf(
                FormulaVariable("V", "Volume"),
                FormulaVariable("r", "Radius")
            )
        ),
        FormulaDefinition(
            id = "geom-rect-perimeter",
            name = "Rectangle Perimeter",
            category = "Geometry",
            rawFormula = "P = 2 * (l + w)",
            leftSide = "P",
            rightSide = "2 * (l + w)",
            description = "Total distance around a rectangle",
            variables = listOf(
                FormulaVariable("P", "Perimeter"),
                FormulaVariable("l", "Length"),
                FormulaVariable("w", "Width")
            )
        ),

        // Custom / Automotive
        FormulaDefinition(
            id = "custom-rear-camera",
            name = "rear camera",
            category = "Automotive",
            rawFormula = "D = (H * 2) + CL",
            leftSide = "D",
            rightSide = "(H * 2) + CL",
            description = "Rear camera safety clearance distance formula",
            variables = listOf(
                FormulaVariable("D", "Distance"),
                FormulaVariable("H", "height"),
                FormulaVariable("CL", "car length")
            )
        )
    )

    fun parseNewFormula(rawInput: String): FormulaDefinition {
        // e.g. formula-new D = (H * 2) + CL
        val input = rawInput.removePrefix("formula-new").trim()
        val parts = input.split("=")
        require(parts.size == 2) { "Formula must contain exactly one '=' separating left and right sides" }

        val left = parts[0].trim()
        val right = parts[1].trim()
        require(left.isNotEmpty() && right.isNotEmpty()) { "Both sides of the formula must be non-empty" }

        // Extract variables using regex
        val varRegex = Regex("""\b([a-zA-Z_][a-zA-Z0-9_]*)\b""")
        val reserved = setOf("pi", "e", "sqrt", "abs", "round", "floor", "ceil", "sin", "cos", "tan", "asin", "acos", "atan", "log", "ln", "exp", "factorial", "min", "max", "sum", "avg")
        val foundVars = mutableSetOf<String>()

        varRegex.findAll(input).forEach { match ->
            val v = match.value
            if (!reserved.contains(v.lowercase())) {
                foundVars.add(v)
            }
        }

        val name = left.lowercase()
        return FormulaDefinition(
            id = "user-formula-${System.currentTimeMillis()}",
            name = name,
            category = "Custom",
            rawFormula = "$left = $right",
            leftSide = left,
            rightSide = right,
            description = "Custom formula $left = $right",
            isBuiltin = false,
            variables = foundVars.map { FormulaVariable(it, it) }
        )
    }

    fun solveFormula(
        formula: FormulaDefinition,
        values: Map<String, String>,
        targetVar: String,
        calc: Calculator,
        baseCtx: EvalContext
    ): FormulaSolveResult {
        val targetLower = targetVar.lowercase()
        val leftLower = formula.leftSide.lowercase()

        val mc = MathContext(32, RoundingMode.HALF_UP)

        // Evaluate known values
        val evalCtx = baseCtx.copy()
        for ((vName, vVal) in values) {
            if (!vName.equals(targetVar, ignoreCase = true)) {
                try {
                    val res = calc.execute(vVal, evalCtx)
                    evalCtx.variables[vName.lowercase()] = EvalVariable(BigDecimal(res.result), res.unit)
                } catch (_: Exception) {
                    evalCtx.variables[vName.lowercase()] = EvalVariable(BigDecimal(vVal))
                }
            }
        }

        val finalValue: BigDecimal

        // Case 1: Direct right-hand side evaluation
        if (targetLower == leftLower) {
            val execRes = calc.execute(formula.rightSide, evalCtx)
            finalValue = BigDecimal(execRes.result)
        } else {
            // Case 2: Numerical solver (f(target) = rightSide - leftSide = 0)
            fun evaluateObjective(x: BigDecimal): BigDecimal {
                val testCtx = evalCtx.copy()
                testCtx.variables[targetLower] = EvalVariable(x)
                val rRes = calc.execute(formula.rightSide, testCtx)
                val lRes = calc.execute(formula.leftSide, testCtx)
                return BigDecimal(rRes.result).subtract(BigDecimal(lRes.result), mc)
            }

            val f0 = evaluateObjective(BigDecimal.ZERO)
            val f1 = evaluateObjective(BigDecimal.ONE)
            val slope = f1.subtract(f0, mc)

            if (slope.compareTo(BigDecimal.ZERO) != 0) {
                val rootLinear = f0.negate().divide(slope, mc)
                val verify = evaluateObjective(rootLinear)
                if (verify.abs() < BigDecimal("1e-9")) {
                    finalValue = rootLinear
                } else {
                    // Secant search
                    var x0 = BigDecimal.ZERO
                    var x1 = BigDecimal.ONE
                    var y0 = f0
                    var y1 = f1
                    var foundRoot = x1

                    for (iter in 0 until 100) {
                        if (y1.abs() < BigDecimal("1e-12")) {
                            foundRoot = x1
                            break
                        }
                        val denom = y1.subtract(y0, mc)
                        if (denom.compareTo(BigDecimal.ZERO) == 0) {
                            x1 = x1.add(BigDecimal.ONE)
                            y1 = evaluateObjective(x1)
                            continue
                        }
                        val xNext = x1.subtract(y1.multiply(x1.subtract(x0, mc), mc).divide(denom, mc), mc)
                        x0 = x1
                        y0 = y1
                        x1 = xNext
                        y1 = evaluateObjective(x1)
                        foundRoot = x1
                    }
                    finalValue = foundRoot
                }
            } else {
                throw IllegalStateException("Cannot solve equation for variable '$targetVar'.")
            }
        }

        val formattedVal = cleanNumberFormat(finalValue, evalCtx.decimalPlaces)

        // Generate concise display matching prompt 8:
        // Formula: "Ohm's Law" Inputs: I=20, R=10
        // V = I * R
        // 200 = 20 * 10
        val inputsStr = values.entries
            .filter { !it.key.equals(targetVar, ignoreCase = true) }
            .joinToString(", ") { "${it.key}=${it.value}" }

        val allValuesMap = values.toMutableMap()
        allValuesMap[targetVar] = formattedVal

        val substituted = formula.rawFormula.replace(Regex("""\b([a-zA-Z_][a-zA-Z0-9_]*)\b""")) { match ->
            val vName = match.value
            allValuesMap.entries.firstOrNull { it.key.equals(vName, ignoreCase = true) }?.value ?: vName
        }

        val summaryLines = listOf(
            "Formula: \"${formula.name}\" Inputs: $inputsStr",
            formula.rawFormula,
            substituted
        )

        return FormulaSolveResult(
            targetVar = targetVar,
            result = finalValue,
            formattedResult = formattedVal,
            inputsStr = inputsStr,
            substitutedFormula = substituted,
            summaryLines = summaryLines
        )
    }
}
