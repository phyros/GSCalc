package com.example.gscalc.ui.main

import androidx.lifecycle.ViewModel
import com.example.gscalc.engine.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.math.BigDecimal
import java.util.UUID

data class HistoryItem(
    val id: String = UUID.randomUUID().toString(),
    val rawInput: String,
    val resultText: String,
    val contextDescription: String? = null,
    val isError: Boolean = false,
    val formulaDetails: List<String>? = null,
    val timestamp: Long = System.currentTimeMillis()
)

data class InteractivePrompt(
    val formula: FormulaDefinition,
    val currentVarIndex: Int,
    val collectedValues: MutableMap<String, String> = mutableMapOf()
) {
    fun currentVariable(): FormulaVariable? {
        return if (currentVarIndex in formula.variables.indices) {
            formula.variables[currentVarIndex]
        } else null
    }
}

data class SuggestionItem(
    val label: String,
    val insertText: String,
    val category: String, // "CMD", "FN", "VAR", "CONST", "FORMULA", "UNIT"
    val description: String
)

class MainScreenViewModel : ViewModel() {
    private val calculator = Calculator()
    val evalContext = EvalContext()

    private val _history = MutableStateFlow<List<HistoryItem>>(emptyList())
    val history: StateFlow<List<HistoryItem>> = _history.asStateFlow()

    private val _inputText = MutableStateFlow("")
    val inputText: StateFlow<String> = _inputText.asStateFlow()

    private val _interactivePrompt = MutableStateFlow<InteractivePrompt?>(null)
    val interactivePrompt: StateFlow<InteractivePrompt?> = _interactivePrompt.asStateFlow()

    private val _angleMode = MutableStateFlow("RAD")
    val angleMode: StateFlow<String> = _angleMode.asStateFlow()

    private val _decimalPlaces = MutableStateFlow(6)
    val decimalPlaces: StateFlow<Int> = _decimalPlaces.asStateFlow()

    private val _suggestions = MutableStateFlow<List<SuggestionItem>>(emptyList())
    val suggestions: StateFlow<List<SuggestionItem>> = _suggestions.asStateFlow()

    private val _formulas = MutableStateFlow<List<FormulaDefinition>>(FormulaLibrary.BUILTIN_FORMULAS)
    val formulas: StateFlow<List<FormulaDefinition>> = _formulas.asStateFlow()

    private val _showFormulasDialog = MutableStateFlow(false)
    val showFormulasDialog: StateFlow<Boolean> = _showFormulasDialog.asStateFlow()

    private val _showHelpDialog = MutableStateFlow(false)
    val showHelpDialog: StateFlow<Boolean> = _showHelpDialog.asStateFlow()

    private val inputHistoryList = mutableListOf<String>()
    private var historyBrowseIndex = -1

    private val builtinCommands = listOf(
        SuggestionItem("help", "help", "CMD", "Show command documentation"),
        SuggestionItem("unit-help", "unit-help", "CMD", "Show physical units list"),
        SuggestionItem("clear", "clear", "CMD", "Clear calculation screen"),
        SuggestionItem("deg", "deg", "CMD", "Set angle mode to Degrees"),
        SuggestionItem("rad", "rad", "CMD", "Set angle mode to Radians"),
        SuggestionItem("formulas", "formulas", "CMD", "Open formula library"),
        SuggestionItem("formula-new", "formula-new ", "CMD", "Add new formula (e.g. formula-new V=I*R)"),
        SuggestionItem("variables", "variables", "CMD", "List defined variables"),
        SuggestionItem("constants", "constants", "CMD", "List constants"),
        SuggestionItem("clear-vars", "clear-vars", "CMD", "Clear all variables")
    )

    private val builtinFunctions = listOf(
        SuggestionItem("sqrt(x)", "sqrt(", "FN", "Square root"),
        SuggestionItem("abs(x)", "abs(", "FN", "Absolute value"),
        SuggestionItem("round(x, n)", "round(", "FN", "Round to n decimals"),
        SuggestionItem("floor(x)", "floor(", "FN", "Floor function"),
        SuggestionItem("ceil(x)", "ceil(", "FN", "Ceiling function"),
        SuggestionItem("sin(x)", "sin(", "FN", "Sine"),
        SuggestionItem("cos(x)", "cos(", "FN", "Cosine"),
        SuggestionItem("tan(x)", "tan(", "FN", "Tangent"),
        SuggestionItem("asin(x)", "asin(", "FN", "Arc sine"),
        SuggestionItem("acos(x)", "acos(", "FN", "Arc cosine"),
        SuggestionItem("atan(x)", "atan(", "FN", "Arc tangent"),
        SuggestionItem("log(x)", "log(", "FN", "Base-10 log"),
        SuggestionItem("ln(x)", "ln(", "FN", "Natural log"),
        SuggestionItem("exp(x)", "exp(", "FN", "Exponential e^x"),
        SuggestionItem("factorial(x)", "factorial(", "FN", "Factorial n!"),
        SuggestionItem("min(a, b)", "min(", "FN", "Minimum value"),
        SuggestionItem("max(a, b)", "max(", "FN", "Maximum value"),
        SuggestionItem("sum(a, b...)", "sum(", "FN", "Sum"),
        SuggestionItem("avg(a, b...)", "avg(", "FN", "Average")
    )

    init {
        // Welcome banner
        _history.value = listOf(
            HistoryItem(
                rawInput = "GSCalc v1.0 [Electronics & Physical Dimension Engine]",
                resultText = "Type any mathematical expression or electronics equation (e.g. 200pF * 18V, 56V * 2A, 100W * 5h).",
                contextDescription = "Terminal ready."
            )
        )
    }

    fun setInputText(text: String) {
        _inputText.value = text
        updateSuggestions(text)
    }

    fun insertTextAtCurrent(snippet: String) {
        val current = _inputText.value
        val updated = current + snippet
        setInputText(updated)
    }

    fun toggleAngleMode() {
        val next = if (_angleMode.value == "RAD") "DEG" else "RAD"
        _angleMode.value = next
        evalContext.angleMode = next
        addHistory("mode", "Angle mode set to $next", isError = false)
    }

    fun toggleFormulasDialog(show: Boolean) {
        _showFormulasDialog.value = show
    }

    fun toggleHelpDialog(show: Boolean) {
        _showHelpDialog.value = show
    }

    fun startFormula(formula: FormulaDefinition) {
        _interactivePrompt.value = InteractivePrompt(
            formula = formula,
            currentVarIndex = 0
        )
        _showFormulasDialog.value = false
        val firstVar = formula.variables.firstOrNull()
        if (firstVar != null) {
            addHistory(
                "formula ${formula.name}",
                "Enter ${firstVar.symbol} (${firstVar.label}) [or type 'calc' to solve]:"
            )
        }
        setInputText("")
    }

    fun cancelPrompt() {
        val prompt = _interactivePrompt.value
        if (prompt != null) {
            _interactivePrompt.value = null
            addHistory("cancel", "Formula execution cancelled.")
            setInputText("")
        }
    }

    fun clearScreen() {
        _history.value = emptyList()
        addHistory("clear", "Screen cleared.")
        setInputText("")
    }

    fun applySuggestion(sug: SuggestionItem) {
        val current = _inputText.value
        val convMatch = Regex("""^(.*?)\s+(to|in|as)\s+([a-zA-Z0-9µΩ°/]*)$""", RegexOption.IGNORE_CASE).find(current)
        if (convMatch != null) {
            val prefix = convMatch.groupValues[1]
            val keyword = convMatch.groupValues[2]
            setInputText("$prefix $keyword ${sug.insertText}")
            return
        }

        if (current.startsWith("formula ", ignoreCase = true)) {
            setInputText(sug.insertText)
            return
        }

        // Replace last token
        val words = current.split(Regex("""[\s,()=+\-*/^]+"""))
        if (words.isNotEmpty()) {
            val lastWord = words.last()
            val before = current.substring(0, current.length - lastWord.length)
            setInputText(before + sug.insertText)
        } else {
            setInputText(sug.insertText)
        }
    }

    private fun updateSuggestions(input: String) {
        val prompt = _interactivePrompt.value
        if (prompt != null) {
            val matches = mutableListOf<SuggestionItem>()
            val trimmed = input.trim().lowercase()
            if ("calc".startsWith(trimmed)) {
                matches.add(SuggestionItem("calc", "calc", "SPECIAL", "Solve for this variable"))
            }
            if ("cancel".startsWith(trimmed)) {
                matches.add(SuggestionItem("cancel", "cancel", "SPECIAL", "Cancel formula execution"))
            }
            _suggestions.value = matches
            return
        }

        val trimmed = input.trim()
        if (trimmed.isEmpty()) {
            _suggestions.value = emptyList()
            return
        }

        val lower = input.lowercase()

        // 1. formula <name>
        if (lower.startsWith("formula ")) {
            val q = input.removePrefix("formula ").trim().lowercase()
            val matches = _formulas.value
                .filter { it.name.lowercase().contains(q) || it.rawFormula.lowercase().contains(q) }
                .take(8)
                .map { SuggestionItem(it.name, "formula ${it.name}", "FORMULA", it.rawFormula) }
            _suggestions.value = matches
            return
        }

        // 2. Unit conversion with dimension-filtering: <expr> (to|in|as) <prefix>
        val convMatch = Regex("""^(.*?)\s+(to|in|as)\s+([a-zA-Z0-9µΩ°/]*)$""", RegexOption.IGNORE_CASE).find(input)
        if (convMatch != null) {
            val sourceExpr = convMatch.groupValues[1].trim()
            val q = convMatch.groupValues[3].trim().lowercase()

            try {
                val tokens = calculator.tokenize(sourceExpr)
                val parseRes = calculator.parse(tokens)
                val evalRes = calculator.evaluate(parseRes.ast, evalContext)

                var sourceCategory: String? = null
                var sourceDims = evalRes.dimensions

                if (evalRes.unit != null && UnitRegistry.isUnit(evalRes.unit)) {
                    val uDef = UnitRegistry.resolveUnit(evalRes.unit)
                    if (uDef != null) {
                        sourceCategory = uDef.category
                        sourceDims = uDef.dimensions
                    }
                } else if (!evalRes.dimensions.isDimensionless) {
                    val known = KnownDimensions.get(evalRes.dimensions)
                    if (known != null) {
                        sourceCategory = known.name.lowercase()
                    }
                }

                if (sourceCategory != null || !sourceDims.isDimensionless) {
                    val allSyms = UnitRegistry.getAllSymbols()
                    val matches = mutableListOf<SuggestionItem>()
                    val seen = mutableSetOf<String>()

                    for (u in allSyms) {
                        val uDef = UnitRegistry.resolveUnit(u) ?: continue
                        val catMatch = sourceCategory != null && uDef.category.equals(sourceCategory, ignoreCase = true)
                        val dimMatch = !sourceDims.isDimensionless && sourceDims == uDef.dimensions

                        if (catMatch || dimMatch) {
                            if (q.isEmpty() || u.lowercase().startsWith(q)) {
                                if (seen.add(u)) {
                                    matches.add(
                                        SuggestionItem(
                                            label = u,
                                            insertText = u,
                                            category = "UNIT",
                                            description = "${uDef.name} (${uDef.category})"
                                        )
                                    )
                                }
                            }
                        }
                    }
                    _suggestions.value = matches.take(8)
                    return
                }
            } catch (_: Exception) {
                // Incomplete expression, continue to generic suggestions
            }
        }

        // 3. General suggestions based on last word
        val words = input.split(Regex("""[\s,()=+\-*/^]+"""))
        val lastWord = words.lastOrNull()?.lowercase() ?: ""
        if (lastWord.isEmpty()) {
            _suggestions.value = emptyList()
            return
        }

        val matches = mutableListOf<SuggestionItem>()

        // Commands
        builtinCommands.filter { it.label.lowercase().startsWith(lastWord) }.forEach { matches.add(it) }

        // Functions
        builtinFunctions.filter { it.label.lowercase().startsWith(lastWord) }.forEach { matches.add(it) }

        // Variables
        evalContext.variables.filter { it.key.startsWith(lastWord) }.forEach {
            val v = it.value
            matches.add(SuggestionItem(it.key, it.key, "VAR", "= ${cleanNumberFormat(v.value)}${if (v.unit != null) " ${v.unit}" else ""}"))
        }

        // Constants
        evalContext.constants.filter { it.key.startsWith(lastWord) }.forEach {
            val c = it.value
            matches.add(SuggestionItem(it.key, it.key, "CONST", "const = ${cleanNumberFormat(c.value)}${if (c.unit != null) " ${c.unit}" else ""}"))
        }

        // Formulas
        _formulas.value.filter { it.name.lowercase().startsWith(lastWord) }.forEach {
            matches.add(SuggestionItem(it.name, "formula ${it.name}", "FORMULA", it.rawFormula))
        }

        // Units
        UnitRegistry.getAllSymbols().filter { it.lowercase().startsWith(lastWord) }.take(6).forEach { u ->
            val def = UnitRegistry.resolveUnit(u)
            if (def != null) {
                matches.add(SuggestionItem(u, u, "UNIT", "${def.name} (${def.category})"))
            }
        }

        _suggestions.value = matches.take(8)
    }

    fun submitCurrentInput() {
        val input = _inputText.value.trim()
        if (input.isEmpty()) return

        inputHistoryList.add(input)
        historyBrowseIndex = inputHistoryList.size

        val prompt = _interactivePrompt.value
        if (prompt != null) {
            handlePromptInput(input, prompt)
            setInputText("")
            return
        }

        val lower = input.lowercase()

        // 1. Internal commands
        when {
            lower == "clear" || lower == "cls" -> {
                clearScreen()
                return
            }
            lower == "help" || lower == "?" -> {
                toggleHelpDialog(true)
                addHistory("help", "Opened interactive documentation.")
                setInputText("")
                return
            }
            lower == "deg" -> {
                _angleMode.value = "DEG"
                evalContext.angleMode = "DEG"
                addHistory("deg", "Angle mode set to Degrees (DEG)")
                setInputText("")
                return
            }
            lower == "rad" -> {
                _angleMode.value = "RAD"
                evalContext.angleMode = "RAD"
                addHistory("rad", "Angle mode set to Radians (RAD)")
                setInputText("")
                return
            }
            lower == "formulas" -> {
                toggleFormulasDialog(true)
                addHistory("formulas", "Opened Formula Library.")
                setInputText("")
                return
            }
            lower.startsWith("formula-new ") -> {
                try {
                    val newF = FormulaLibrary.parseNewFormula(input)
                    _formulas.value = _formulas.value + newF
                    addHistory(input, "Formula '${newF.name}' added successfully! [${newF.rawFormula}]")
                } catch (e: Exception) {
                    addHistory(input, e.message ?: "Failed to add formula", isError = true)
                }
                setInputText("")
                return
            }
            lower.startsWith("formula ") -> {
                val formulaName = input.removePrefix("formula ").trim()
                val targetFormula = _formulas.value.firstOrNull { it.name.equals(formulaName, ignoreCase = true) }
                if (targetFormula != null) {
                    startFormula(targetFormula)
                } else {
                    addHistory(input, "Formula '$formulaName' not found. Type 'formulas' to view library.", isError = true)
                    setInputText("")
                }
                return
            }
            lower == "variables" -> {
                val vars = evalContext.variables
                if (vars.isEmpty()) {
                    addHistory("variables", "No variables currently defined.")
                } else {
                    val details = vars.entries.map { "• ${it.key} = ${cleanNumberFormat(it.value.value)}${if (it.value.unit != null) " ${it.value.unit}" else ""}" }
                    _history.value = _history.value + HistoryItem(
                        rawInput = "variables",
                        resultText = "${vars.size} variable(s) defined",
                        formulaDetails = details
                    )
                }
                setInputText("")
                return
            }
            lower == "constants" -> {
                val consts = evalContext.constants
                if (consts.isEmpty()) {
                    addHistory("constants", "No user constants defined.")
                } else {
                    val details = consts.entries.map { "• const ${it.key} = ${cleanNumberFormat(it.value.value)}${if (it.value.unit != null) " ${it.value.unit}" else ""}" }
                    _history.value = _history.value + HistoryItem(
                        rawInput = "constants",
                        resultText = "${consts.size} constant(s) defined",
                        formulaDetails = details
                    )
                }
                setInputText("")
                return
            }
            lower == "clear-vars" -> {
                evalContext.variables.clear()
                addHistory("clear-vars", "All variables cleared.")
                setInputText("")
                return
            }
        }

        // 2. Standard arithmetic / dimensional calculation
        try {
            evalContext.decimalPlaces = _decimalPlaces.value
            val calcRes = calculator.execute(input, evalContext)
            _history.value = _history.value + HistoryItem(
                rawInput = calcRes.resolvedInput,
                resultText = calcRes.displayResult,
                contextDescription = calcRes.conversionInfo
            )
        } catch (e: Exception) {
            addHistory(input, e.message ?: "Evaluation error", isError = true)
        }

        setInputText("")
    }

    private fun handlePromptInput(input: String, prompt: InteractivePrompt) {
        val lower = input.lowercase()
        if (lower == "cancel") {
            cancelPrompt()
            return
        }

        val currentVar = prompt.currentVariable() ?: return

        if (lower == "calc") {
            // Solve for this variable!
            try {
                val solved = FormulaLibrary.solveFormula(
                    formula = prompt.formula,
                    values = prompt.collectedValues,
                    targetVar = currentVar.symbol,
                    calc = calculator,
                    baseCtx = evalContext
                )

                _history.value = _history.value + HistoryItem(
                    rawInput = "formula ${prompt.formula.name} [solve ${currentVar.symbol}]",
                    resultText = "${currentVar.symbol} = ${solved.formattedResult}",
                    formulaDetails = solved.summaryLines
                )
            } catch (e: Exception) {
                addHistory("formula ${prompt.formula.name}", e.message ?: "Failed to solve formula", isError = true)
            }
            _interactivePrompt.value = null
            return
        }

        // User entered a value
        prompt.collectedValues[currentVar.symbol] = input
        val nextIdx = prompt.currentVarIndex + 1

        if (nextIdx < prompt.formula.variables.size) {
            _interactivePrompt.value = prompt.copy(currentVarIndex = nextIdx)
            val nextVar = prompt.formula.variables[nextIdx]
            addHistory(
                input,
                "Enter ${nextVar.symbol} (${nextVar.label}) [or type 'calc' to solve]:"
            )
        } else {
            // All variables filled, solve for isolated left side variable
            try {
                val solved = FormulaLibrary.solveFormula(
                    formula = prompt.formula,
                    values = prompt.collectedValues,
                    targetVar = prompt.formula.leftSide,
                    calc = calculator,
                    baseCtx = evalContext
                )

                _history.value = _history.value + HistoryItem(
                    rawInput = "formula ${prompt.formula.name}",
                    resultText = "${prompt.formula.leftSide} = ${solved.formattedResult}",
                    formulaDetails = solved.summaryLines
                )
            } catch (e: Exception) {
                addHistory("formula ${prompt.formula.name}", e.message ?: "Failed to evaluate formula", isError = true)
            }
            _interactivePrompt.value = null
        }
    }

    private fun addHistory(raw: String, res: String, isError: Boolean = false) {
        _history.value = _history.value + HistoryItem(
            rawInput = raw,
            resultText = res,
            isError = isError
        )
    }
}
