package com.example.gscalc.ui.main

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.gscalc.engine.FormulaDefinition
import com.example.gscalc.theme.*

@Composable
fun MainScreen(
    modifier: Modifier = Modifier,
    viewModel: MainScreenViewModel = viewModel()
) {
    val history by viewModel.history.collectAsStateWithLifecycle()
    val inputText by viewModel.inputText.collectAsStateWithLifecycle()
    val prompt by viewModel.interactivePrompt.collectAsStateWithLifecycle()
    val angleMode by viewModel.angleMode.collectAsStateWithLifecycle()
    val suggestions by viewModel.suggestions.collectAsStateWithLifecycle()
    val formulas by viewModel.formulas.collectAsStateWithLifecycle()
    val showFormulasDialog by viewModel.showFormulasDialog.collectAsStateWithLifecycle()
    val showHelpDialog by viewModel.showHelpDialog.collectAsStateWithLifecycle()

    val listState = rememberLazyListState()

    // Auto-scroll to bottom on new history entry
    LaunchedEffect(history.size) {
        if (history.isNotEmpty()) {
            listState.animateScrollToItem(history.size - 1)
        }
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(TerminalBackground)
    ) {
        // --- 1. Top Terminal Header ---
        TerminalTopBar(
            angleMode = angleMode,
            onToggleAngle = { viewModel.toggleAngleMode() },
            onOpenFormulas = { viewModel.toggleFormulasDialog(true) },
            onClear = { viewModel.clearScreen() },
            onOpenHelp = { viewModel.toggleHelpDialog(true) }
        )

        // --- 2. Interactive Prompt Banner (if active) ---
        if (prompt != null) {
            val curVar = prompt?.currentVariable()
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(TerminalSurfaceElevated)
                    .border(1.dp, TerminalAmber, RoundedCornerShape(0.dp))
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "⚡ FORMULA: ${prompt?.formula?.name?.uppercase()}",
                        color = TerminalAmber,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Bold,
                        fontSize = 12.sp
                    )
                    Text(
                        text = "Enter ${curVar?.symbol} (${curVar?.label}) or type 'calc'",
                        color = TextPrimary,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 13.sp
                    )
                }
                Text(
                    text = "[CANCEL]",
                    color = TerminalRed,
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.Bold,
                    fontSize = 12.sp,
                    modifier = Modifier
                        .clickable { viewModel.cancelPrompt() }
                        .padding(start = 8.dp, top = 4.dp, bottom = 4.dp)
                )
            }
        }

        // --- 3. Scrollable History List ---
        LazyColumn(
            state = listState,
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 6.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            items(history, key = { it.id }) { item ->
                HistoryItemView(item = item)
            }
        }

        // --- 4. Autocomplete Suggestions Overlay ---
        if (suggestions.isNotEmpty()) {
            SuggestionsCard(
                suggestions = suggestions,
                onSelect = { viewModel.applySuggestion(it) }
            )
        }

        // --- 5. Quick Mobile Keypad Bar ---
        QuickKeypad(
            onInsert = { viewModel.insertTextAtCurrent(it) },
            onBackspace = {
                if (inputText.isNotEmpty()) {
                    viewModel.setInputText(inputText.dropLast(1))
                }
            },
            onClear = { viewModel.setInputText("") }
        )

        // --- 6. Command Input Field ---
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(TerminalSurface)
                .border(1.dp, TerminalBorder)
                .padding(horizontal = 10.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "> ",
                color = TerminalCyan,
                fontFamily = FontFamily.Monospace,
                fontWeight = FontWeight.Bold,
                fontSize = 18.sp
            )

            BasicTextField(
                value = inputText,
                onValueChange = { viewModel.setInputText(it) },
                textStyle = TextStyle(
                    color = TextPrimary,
                    fontFamily = FontFamily.Monospace,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Medium
                ),
                cursorBrush = SolidColor(TerminalCyan),
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Go),
                keyboardActions = KeyboardActions(onGo = { viewModel.submitCurrentInput() }),
                singleLine = true,
                modifier = Modifier
                    .weight(1f)
                    .padding(horizontal = 4.dp)
            )

            Button(
                onClick = { viewModel.submitCurrentInput() },
                colors = ButtonDefaults.buttonColors(
                    containerColor = TerminalCyan,
                    contentColor = TerminalBackground
                ),
                shape = RoundedCornerShape(4.dp),
                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                modifier = Modifier.height(34.dp)
            ) {
                Text(
                    text = "RUN",
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.Bold,
                    fontSize = 13.sp
                )
            }
        }
    }

    // --- Dialogs ---
    if (showFormulasDialog) {
        FormulasDialog(
            formulas = formulas,
            onSelect = { viewModel.startFormula(it) },
            onDismiss = { viewModel.toggleFormulasDialog(false) }
        )
    }

    if (showHelpDialog) {
        HelpDialog(
            onDismiss = { viewModel.toggleHelpDialog(false) }
        )
    }
}

@Composable
fun TerminalTopBar(
    angleMode: String,
    onToggleAngle: () -> Unit,
    onOpenFormulas: () -> Unit,
    onClear: () -> Unit,
    onOpenHelp: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(TerminalSurface)
            .border(1.dp, TerminalBorder)
            .padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                text = ">_ ",
                color = TerminalCyan,
                fontFamily = FontFamily.Monospace,
                fontWeight = FontWeight.Bold,
                fontSize = 18.sp
            )
            Column {
                Text(
                    text = "GSCalc",
                    color = TextPrimary,
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.Bold,
                    fontSize = 15.sp
                )
                Text(
                    text = "DIMENSION ENGINE",
                    color = TerminalCyan,
                    fontFamily = FontFamily.Monospace,
                    fontSize = 9.sp,
                    letterSpacing = 1.sp
                )
            }
        }

        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            // Angle mode badge
            Box(
                modifier = Modifier
                    .background(TerminalSurfaceElevated, RoundedCornerShape(4.dp))
                    .border(1.dp, TerminalBorder, RoundedCornerShape(4.dp))
                    .clickable { onToggleAngle() }
                    .padding(horizontal = 8.dp, vertical = 4.dp)
            ) {
                Text(
                    text = angleMode,
                    color = TerminalAmber,
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.Bold,
                    fontSize = 11.sp
                )
            }

            // Formulas button
            Box(
                modifier = Modifier
                    .background(TerminalSurfaceElevated, RoundedCornerShape(4.dp))
                    .border(1.dp, TerminalBorder, RoundedCornerShape(4.dp))
                    .clickable { onOpenFormulas() }
                    .padding(horizontal = 8.dp, vertical = 4.dp)
            ) {
                Text(
                    text = "FORMULAS",
                    color = TerminalGreen,
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.Bold,
                    fontSize = 11.sp
                )
            }

            // CLR button
            Box(
                modifier = Modifier
                    .background(TerminalSurfaceElevated, RoundedCornerShape(4.dp))
                    .border(1.dp, TerminalBorder, RoundedCornerShape(4.dp))
                    .clickable { onClear() }
                    .padding(horizontal = 8.dp, vertical = 4.dp)
            ) {
                Text(
                    text = "CLR",
                    color = TextSecondary,
                    fontFamily = FontFamily.Monospace,
                    fontSize = 11.sp
                )
            }

            // Help button
            Box(
                modifier = Modifier
                    .background(TerminalSurfaceElevated, RoundedCornerShape(4.dp))
                    .border(1.dp, TerminalBorder, RoundedCornerShape(4.dp))
                    .clickable { onOpenHelp() }
                    .padding(horizontal = 8.dp, vertical = 4.dp)
            ) {
                Text(
                    text = "?",
                    color = TerminalCyan,
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.Bold,
                    fontSize = 11.sp
                )
            }
        }
    }
}

@Composable
fun HistoryItemView(item: HistoryItem) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(TerminalSurface, RoundedCornerShape(4.dp))
            .border(1.dp, TerminalBorder, RoundedCornerShape(4.dp))
            .padding(10.dp)
    ) {
        // User command
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                text = "> ",
                color = TerminalCyan,
                fontFamily = FontFamily.Monospace,
                fontWeight = FontWeight.Bold,
                fontSize = 14.sp
            )
            Text(
                text = item.rawInput,
                color = TextPrimary,
                fontFamily = FontFamily.Monospace,
                fontSize = 14.sp
            )
        }

        Spacer(modifier = Modifier.height(4.dp))

        // Main Result
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                text = if (item.isError) "ERR: " else "= ",
                color = if (item.isError) TerminalRed else TerminalGreen,
                fontFamily = FontFamily.Monospace,
                fontWeight = FontWeight.Bold,
                fontSize = 15.sp
            )
            Text(
                text = item.resultText,
                color = if (item.isError) TerminalRed else TerminalGreen,
                fontFamily = FontFamily.Monospace,
                fontWeight = FontWeight.Bold,
                fontSize = 16.sp
            )
        }

        // Context / Physical description (e.g. Electric charge Q = C x V)
        if (!item.contextDescription.isNullOrEmpty()) {
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = item.contextDescription,
                color = TextSecondary,
                fontFamily = FontFamily.Monospace,
                fontSize = 12.sp
            )
        }

        // Formula Breakdown (Inputs, Formula, Substituted Equation e.g. 200 = 20 * 10)
        if (!item.formulaDetails.isNullOrEmpty()) {
            Spacer(modifier = Modifier.height(6.dp))
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(TerminalSurfaceElevated, RoundedCornerShape(4.dp))
                    .padding(8.dp)
            ) {
                item.formulaDetails.forEach { line ->
                    Text(
                        text = line,
                        color = TextPrimary,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 12.sp
                    )
                }
            }
        }
    }
}

@Composable
fun SuggestionsCard(
    suggestions: List<SuggestionItem>,
    onSelect: (SuggestionItem) -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(TerminalSurfaceElevated)
            .border(1.dp, TerminalBorder)
            .padding(vertical = 4.dp)
    ) {
        suggestions.forEach { sug ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onSelect(sug) }
                    .padding(horizontal = 12.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                // Category badge
                val (badgeBg, badgeFg) = when (sug.category) {
                    "CMD" -> Pair(TerminalCyan.copy(alpha = 0.2f), TerminalCyan)
                    "FN" -> Pair(TerminalPurple.copy(alpha = 0.2f), TerminalPurple)
                    "FORMULA" -> Pair(TerminalGreen.copy(alpha = 0.2f), TerminalGreen)
                    "UNIT" -> Pair(TerminalAmber.copy(alpha = 0.2f), TerminalAmber)
                    "VAR", "CONST" -> Pair(TextSecondary.copy(alpha = 0.2f), TextPrimary)
                    else -> Pair(TerminalCyan.copy(alpha = 0.2f), TerminalCyan)
                }

                Box(
                    modifier = Modifier
                        .background(badgeBg, RoundedCornerShape(3.dp))
                        .padding(horizontal = 6.dp, vertical = 2.dp)
                ) {
                    Text(
                        text = sug.category,
                        color = badgeFg,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Bold,
                        fontSize = 10.sp
                    )
                }

                Spacer(modifier = Modifier.width(8.dp))

                Text(
                    text = sug.label,
                    color = TextPrimary,
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.Bold,
                    fontSize = 14.sp
                )

                Spacer(modifier = Modifier.width(8.dp))

                Text(
                    text = sug.description,
                    color = TextMuted,
                    fontFamily = FontFamily.Monospace,
                    fontSize = 12.sp,
                    maxLines = 1
                )
            }
        }
    }
}

@Composable
fun QuickKeypad(
    onInsert: (String) -> Unit,
    onBackspace: () -> Unit,
    onClear: () -> Unit
) {
    val row1 = listOf("(", ")", "^", "√", "to", "ans", "calc", "Ω", "µ")
    val row2 = listOf("+", "-", "*", "/", "=", "CLR", "⌫")

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(TerminalSurfaceElevated)
            .border(1.dp, TerminalBorder)
            .padding(vertical = 4.dp, horizontal = 4.dp)
    ) {
        // Row 1
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            row1.forEach { key ->
                val snippet = if (key == "√") "sqrt(" else if (key == "to") " to " else key
                QuickKeyButton(label = key, onClick = { onInsert(snippet) })
            }
        }

        Spacer(modifier = Modifier.height(4.dp))

        // Row 2
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            row2.forEach { key ->
                when (key) {
                    "CLR" -> QuickKeyButton(label = key, color = TerminalRed, onClick = onClear)
                    "⌫" -> QuickKeyButton(label = key, color = TerminalAmber, onClick = onBackspace)
                    else -> QuickKeyButton(label = key, onClick = { onInsert(key) })
                }
            }
        }
    }
}

@Composable
fun QuickKeyButton(
    label: String,
    color: Color = TerminalCyan,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .background(TerminalSurface, RoundedCornerShape(4.dp))
            .border(1.dp, TerminalBorder, RoundedCornerShape(4.dp))
            .clickable { onClick() }
            .padding(horizontal = 11.dp, vertical = 6.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = label,
            color = color,
            fontFamily = FontFamily.Monospace,
            fontWeight = FontWeight.Bold,
            fontSize = 13.sp
        )
    }
}

@Composable
fun FormulasDialog(
    formulas: List<FormulaDefinition>,
    onSelect: (FormulaDefinition) -> Unit,
    onDismiss: () -> Unit
) {
    Dialog(onDismissRequest = onDismiss) {
        Surface(
            shape = RoundedCornerShape(8.dp),
            color = TerminalSurface,
            border = androidx.compose.foundation.BorderStroke(1.dp, TerminalBorder),
            modifier = Modifier
                .fillMaxWidth()
                .fillMaxHeight(0.85f)
                .padding(8.dp)
        ) {
            Column(modifier = Modifier.padding(16.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "FORMULA LIBRARY",
                        color = TerminalGreen,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Bold,
                        fontSize = 16.sp
                    )
                    Text(
                        text = "[CLOSE]",
                        color = TextSecondary,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 12.sp,
                        modifier = Modifier.clickable { onDismiss() }
                    )
                }

                Spacer(modifier = Modifier.height(12.dp))

                LazyColumn(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    val grouped = formulas.groupBy { it.category }
                    grouped.forEach { (cat, list) ->
                        item {
                            Text(
                                text = ":: ${cat.uppercase()}",
                                color = TerminalAmber,
                                fontFamily = FontFamily.Monospace,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                                modifier = Modifier.padding(top = 8.dp, bottom = 4.dp)
                            )
                        }
                        items(list) { formula ->
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .background(TerminalSurfaceElevated, RoundedCornerShape(4.dp))
                                    .border(1.dp, TerminalBorder, RoundedCornerShape(4.dp))
                                    .clickable { onSelect(formula) }
                                    .padding(10.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(
                                        text = formula.name,
                                        color = TextPrimary,
                                        fontFamily = FontFamily.Monospace,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 14.sp
                                    )
                                    Text(
                                        text = "RUN >",
                                        color = TerminalCyan,
                                        fontFamily = FontFamily.Monospace,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 12.sp
                                    )
                                }
                                Text(
                                    text = formula.rawFormula,
                                    color = TerminalGreen,
                                    fontFamily = FontFamily.Monospace,
                                    fontSize = 13.sp
                                )
                                Text(
                                    text = formula.description,
                                    color = TextSecondary,
                                    fontFamily = FontFamily.Monospace,
                                    fontSize = 11.sp
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun HelpDialog(onDismiss: () -> Unit) {
    Dialog(onDismissRequest = onDismiss) {
        Surface(
            shape = RoundedCornerShape(8.dp),
            color = TerminalSurface,
            border = androidx.compose.foundation.BorderStroke(1.dp, TerminalBorder),
            modifier = Modifier
                .fillMaxWidth()
                .fillMaxHeight(0.85f)
                .padding(8.dp)
        ) {
            Column(modifier = Modifier.padding(16.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "TERMINAL REFERENCE",
                        color = TerminalCyan,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Bold,
                        fontSize = 16.sp
                    )
                    Text(
                        text = "[CLOSE]",
                        color = TextSecondary,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 12.sp,
                        modifier = Modifier.clickable { onDismiss() }
                    )
                }

                Spacer(modifier = Modifier.height(12.dp))

                LazyColumn(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    item {
                        HelpSection(
                            title = "ELECTRONICS EXAMPLES",
                            lines = listOf(
                                "200pF * 18V  ->  3.6 nC (Q = C × V)",
                                "56V * 2A     ->  112 W (P = V × I)",
                                "12V / 2A     ->  6 Ω (R = V / I)",
                                "100W * 5h    ->  500 Wh (E = P × t)",
                                "10kΩ * 100uF ->  1 s (τ = R × C)"
                            )
                        )
                    }

                    item {
                        HelpSection(
                            title = "CONVERSIONS & UNITS",
                            lines = listOf(
                                "20GB to MB   ->  20,000 MB",
                                "100W * 5h to J -> 1,800,000 J",
                                "100 kPa to bar -> 1 bar",
                                "5 km to m    ->  5,000 m"
                            )
                        )
                    }

                    item {
                        HelpSection(
                            title = "FORMULAS",
                            lines = listOf(
                                "formula Ohm's Law  ->  interactive prompt",
                                "type 'calc' when prompted for the unknown variable",
                                "formula-new D=(H*2)+CL -> register custom formula"
                            )
                        )
                    }

                    item {
                        HelpSection(
                            title = "COMMANDS",
                            lines = listOf(
                                "deg / rad     -> Switch angle mode",
                                "clear         -> Clear screen",
                                "variables     -> Show stored variables",
                                "constants     -> Show user constants",
                                "clear-vars    -> Purge variables"
                            )
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun HelpSection(title: String, lines: List<String>) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(TerminalSurfaceElevated, RoundedCornerShape(4.dp))
            .border(1.dp, TerminalBorder, RoundedCornerShape(4.dp))
            .padding(10.dp)
    ) {
        Text(
            text = title,
            color = TerminalAmber,
            fontFamily = FontFamily.Monospace,
            fontWeight = FontWeight.Bold,
            fontSize = 12.sp
        )
        Spacer(modifier = Modifier.height(4.dp))
        lines.forEach { line ->
            Text(
                text = line,
                color = TextPrimary,
                fontFamily = FontFamily.Monospace,
                fontSize = 12.sp
            )
        }
    }
}
