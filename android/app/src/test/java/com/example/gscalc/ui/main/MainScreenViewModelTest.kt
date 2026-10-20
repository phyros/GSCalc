package com.example.gscalc.ui.main

import junit.framework.TestCase.assertEquals
import junit.framework.TestCase.assertTrue
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.Test

class MainScreenViewModelTest {
    @Test
    fun testInitialState() = runTest {
        val viewModel = MainScreenViewModel()
        val history = viewModel.history.first()
        assertTrue(history.isNotEmpty())
        assertEquals("RAD", viewModel.angleMode.first())
    }

    @Test
    fun testSubmitCalculation() = runTest {
        val viewModel = MainScreenViewModel()
        viewModel.setInputText("200pF * 18V")
        viewModel.submitCurrentInput()

        val history = viewModel.history.first()
        val last = history.last()
        assertEquals("3.6 nC", last.resultText)
    }

    @Test
    fun testAngleModeToggle() = runTest {
        val viewModel = MainScreenViewModel()
        assertEquals("RAD", viewModel.angleMode.first())
        viewModel.toggleAngleMode()
        assertEquals("DEG", viewModel.angleMode.first())
    }
}
