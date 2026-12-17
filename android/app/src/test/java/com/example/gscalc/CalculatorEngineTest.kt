package com.example.gscalc

import com.example.gscalc.engine.*
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import java.math.BigDecimal

class CalculatorEngineTest {
    private lateinit var calculator: Calculator
    private lateinit var ctx: EvalContext

    @Before
    fun setup() {
        calculator = Calculator()
        ctx = EvalContext()
    }

    @Test
    fun testUnaryMinusBindsLooserThanPower() {
        assertEquals("-4", calculator.execute("-2^2", ctx).result)
        assertEquals("4", calculator.execute("(-2)^2", ctx).result)
        assertEquals("0.5", calculator.execute("2^-1", ctx).result)
        assertEquals("512", calculator.execute("2^3^2", ctx).result)
    }

    @Test
    fun testCapacitanceVoltageCharge() {
        // 200pF * 18V = 3.6 nC
        val res = calculator.execute("200pF * 18V", ctx)
        assertEquals("3.6 nC", res.result)
        assertTrue(res.conversionInfo?.contains("charge", ignoreCase = true) == true)
    }

    @Test
    fun testVoltageCurrentPower() {
        // 56V * 2A = 112 W
        val res = calculator.execute("56V * 2A", ctx)
        assertEquals("112 W", res.result)
        assertTrue(res.conversionInfo?.contains("power", ignoreCase = true) == true)
    }

    @Test
    fun testVoltageCurrentResistance() {
        // 12V / 2A = 6 Ω
        val res = calculator.execute("12V / 2A", ctx)
        assertEquals("6 Ω", res.result)
        assertTrue(res.conversionInfo?.contains("resistance", ignoreCase = true) == true)
    }

    @Test
    fun testPowerTimeEnergy() {
        // 100W * 5h = 500 Wh
        val res = calculator.execute("100W * 5h", ctx)
        assertEquals("500 Wh", res.result)
        assertTrue(res.conversionInfo?.contains("energy", ignoreCase = true) == true)
    }

    @Test
    fun testRcTimeConstant() {
        // 10kΩ * 100uF = 1 s
        val res = calculator.execute("10kΩ * 100uF", ctx)
        assertEquals("1 s", res.result)
        assertTrue(res.conversionInfo?.contains("time constant", ignoreCase = true) == true)
    }

    @Test
    fun testUnitConversion() {
        // 20GB to MB = 20000 MB
        val res = calculator.execute("20GB to MB", ctx)
        assertEquals("20000 MB", res.displayResult)
    }

    @Test(expected = IllegalArgumentException::class)
    fun testIncompatibleDimensionAddition() {
        // 5V + 2A should fail
        calculator.execute("5V + 2A", ctx)
    }

    @Test
    fun testFormulaSolveOhm() {
        val ohm = FormulaLibrary.BUILTIN_FORMULAS.first { it.name == "Ohm's Law" }
        val values = mapOf("I" to "20", "R" to "10")
        val solved = FormulaLibrary.solveFormula(ohm, values, "V", calculator, ctx)
        assertEquals("200", solved.formattedResult)
        assertEquals("V = I * R", solved.summaryLines[1])
        assertEquals("200 = 20 * 10", solved.summaryLines[2])
    }
}
