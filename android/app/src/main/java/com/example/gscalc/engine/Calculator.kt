package com.example.gscalc.engine

import java.math.BigDecimal
import java.math.MathContext
import java.math.RoundingMode
import kotlin.math.*

data class EvalVariable(
    val value: BigDecimal,
    val unit: String? = null
)

data class EvalQuantity(
    val value: BigDecimal,
    val dimensions: DimensionVector = DIMENSIONLESS,
    val unit: String? = null,
    val preferredUnit: String? = null,
    val contextDescription: String? = null,
    val originalValue: BigDecimal? = null
)

class EvalContext(
    var ans: BigDecimal? = null,
    var ansQuantity: EvalQuantity? = null,
    val variables: MutableMap<String, EvalVariable> = mutableMapOf(),
    val constants: MutableMap<String, EvalVariable> = mutableMapOf(),
    var angleMode: String = "RAD", // "RAD" or "DEG"
    var decimalPlaces: Int = 6,
    var engineering: Boolean = false
) {
    fun copy(): EvalContext {
        val newCtx = EvalContext(
            ans = ans,
            ansQuantity = ansQuantity,
            angleMode = angleMode,
            decimalPlaces = decimalPlaces,
            engineering = engineering
        )
        newCtx.variables.putAll(variables)
        newCtx.constants.putAll(constants)
        return newCtx
    }
}

enum class TokenType {
    NUMBER,
    IDENT,
    OPERATOR,
    PERCENT,
    LPAREN,
    RPAREN,
    COMMA,
    ASSIGN,
    CONVERT_KEYWORD,
    EOF
}

data class Token(val type: TokenType, val value: String, val pos: Int)

sealed class ASTNode {
    data class Number(val value: BigDecimal) : ASTNode()
    data class Variable(val name: String) : ASTNode()
    data class Binary(val op: String, val left: ASTNode, val right: ASTNode) : ASTNode()
    data class Unary(val op: String, val argument: ASTNode) : ASTNode()
    data class Percent(val argument: ASTNode) : ASTNode()
    data class PercentOf(val percent: ASTNode, val base: ASTNode) : ASTNode()
    data class FunctionCall(val name: String, val args: List<ASTNode>) : ASTNode()
    data class Quantity(val value: ASTNode, val unit: String) : ASTNode()
}

enum class ParseKind {
    MATH,
    ASSIGNMENT,
    CONSTANT_ASSIGNMENT,
    CONVERSION
}

data class ParseResult(
    val kind: ParseKind,
    val targetVar: String? = null,
    val ast: ASTNode,
    val targetUnit: String? = null
)

data class CalculationResult(
    val resolvedInput: String,
    val result: String,
    val displayResult: String,
    val numericResult: Double? = null,
    val type: String = "math", // "math", "assignment", "conversion", "error"
    val unit: String? = null,
    val targetUnit: String? = null,
    val conversionInfo: String? = null,
    val isConstant: Boolean = false,
    val assignedConst: String? = null,
    val assignedVar: String? = null
)

class Calculator {
    private val mc = MathContext(32, RoundingMode.HALF_UP)
    private val reservedWords = setOf(
        "ans", "pi", "e", "to", "in", "as", "of",
        "sqrt", "abs", "round", "floor", "ceil",
        "sin", "cos", "tan", "asin", "acos", "atan",
        "log", "ln", "exp", "factorial", "min", "max", "sum", "avg"
    )

    fun tokenize(input: String): List<Token> {
        val tokens = mutableListOf<Token>()
        var i = 0
        val len = input.length

        while (i < len) {
            val char = input[i]

            if (char.isWhitespace()) {
                i++
                continue
            }

            // Numbers (including scientific notation 1e-5 or decimal 12.34)
            if (char.isDigit() || (char == '.' && i + 1 < len && input[i + 1].isDigit())) {
                val start = i
                var hasDot = false
                var hasExp = false

                while (i < len) {
                    val c = input[i]
                    if (c == '.') {
                        if (hasDot || hasExp) break
                        hasDot = true
                        i++
                    } else if (c == 'e' || c == 'E') {
                        if (hasExp) break
                        if (i + 1 < len && (input[i + 1].isDigit() || input[i + 1] == '+' || input[i + 1] == '-')) {
                            hasExp = true
                            i++
                            if (input[i] == '+' || input[i] == '-') i++
                        } else {
                            break
                        }
                    } else if (c.isDigit()) {
                        i++
                    } else {
                        break
                    }
                }
                tokens.add(Token(TokenType.NUMBER, input.substring(start, i), start))
                continue
            }

            // Superscript exponents
            if (char == '²') {
                tokens.add(Token(TokenType.OPERATOR, "^", i))
                tokens.add(Token(TokenType.NUMBER, "2", i))
                i++
                continue
            }
            if (char == '³') {
                tokens.add(Token(TokenType.OPERATOR, "^", i))
                tokens.add(Token(TokenType.NUMBER, "3", i))
                i++
                continue
            }

            // Multiplication and division variants
            if (char == '×' || char == '·') {
                tokens.add(Token(TokenType.OPERATOR, "*", i))
                i++
                continue
            }
            if (char == '÷') {
                tokens.add(Token(TokenType.OPERATOR, "/", i))
                i++
                continue
            }

            // Identifiers / units / keywords
            if (char.isLetter() || char == '_' || char == '°' || char == 'Ω' || char == 'ω' || char == 'µ' || char == 'μ') {
                val start = i
                while (i < len && (input[i].isLetterOrDigit() || input[i] == '_' || input[i] == '°' || input[i] == 'Ω' || input[i] == 'ω' || input[i] == 'µ' || input[i] == 'μ' || input[i] == '/')) {
                    if (input[i] == '/' && i + 1 < len && input[i + 1].isLetter()) {
                        i++
                        continue
                    }
                    if (input[i] == '/') break
                    i++
                }
                val word = input.substring(start, i)
                val lower = word.lowercase()

                when (lower) {
                    "to", "in", "as" -> tokens.add(Token(TokenType.CONVERT_KEYWORD, lower, start))
                    "of" -> tokens.add(Token(TokenType.OPERATOR, "of", start))
                    else -> tokens.add(Token(TokenType.IDENT, word, start))
                }
                continue
            }

            // Single characters
            when (char) {
                '=' -> tokens.add(Token(TokenType.ASSIGN, "=", i))
                '%' -> tokens.add(Token(TokenType.PERCENT, "%", i))
                '(' -> tokens.add(Token(TokenType.LPAREN, "(", i))
                ')' -> tokens.add(Token(TokenType.RPAREN, ")", i))
                ',' -> tokens.add(Token(TokenType.COMMA, ",", i))
                '+', '-', '*', '/', '^' -> tokens.add(Token(TokenType.OPERATOR, char.toString(), i))
                else -> throw IllegalArgumentException("Unexpected character '$char' at position ${i + 1}")
            }
            i++
        }

        tokens.add(Token(TokenType.EOF, "", i))
        return tokens
    }

    fun preprocessInput(raw: String, hasAns: Boolean): Pair<String, Boolean> {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) return Pair(raw, false)

        val first = trimmed[0]
        val isBinary = first in listOf('+', '*', '/', '^', '×', '·', '÷')
        val isLeadingMinus = first == '-'

        if (hasAns && (isBinary || isLeadingMinus)) {
            return Pair("ans $trimmed", true)
        }
        return Pair(raw, false)
    }

    fun parse(tokens: List<Token>): ParseResult {
        var index = 0

        fun peek(): Token = if (index < tokens.size) tokens[index] else Token(TokenType.EOF, "", -1)
        fun consume(expectedType: TokenType? = null, expectedVal: String? = null): Token {
            val tok = peek()
            if (expectedType != null && tok.type != expectedType) {
                throw IllegalArgumentException("Expected $expectedType but found ${tok.type} ('${tok.value}')")
            }
            if (expectedVal != null && !tok.value.equals(expectedVal, ignoreCase = true)) {
                throw IllegalArgumentException("Expected '$expectedVal' but found '${tok.value}'")
            }
            index++
            return tok
        }

        // 1. Constant Assignment: const IDENT = expr [to unit]
        if (tokens.size >= 3 && tokens[0].type == TokenType.IDENT && tokens[0].value.equals("const", ignoreCase = true) && tokens[1].type == TokenType.IDENT && tokens[2].type == TokenType.ASSIGN) {
            val constName = tokens[1].value
            if (reservedWords.contains(constName.lowercase())) {
                throw IllegalArgumentException("Cannot assign to reserved identifier '$constName'")
            }
            index = 3
            val expr = parseExpression(::peek, ::consume)
            var targetUnit: String? = null
            if (peek().type == TokenType.CONVERT_KEYWORD) {
                consume(TokenType.CONVERT_KEYWORD)
                targetUnit = consume(TokenType.IDENT).value
            }
            if (peek().type != TokenType.EOF) {
                throw IllegalArgumentException("Unexpected token '${peek().value}' after constant assignment")
            }
            return ParseResult(ParseKind.CONSTANT_ASSIGNMENT, constName, expr, targetUnit)
        }

        // 2. Variable Assignment: IDENT = expr [to unit]
        if (tokens.size >= 2 && tokens[0].type == TokenType.IDENT && tokens[1].type == TokenType.ASSIGN) {
            val varName = tokens[0].value
            if (reservedWords.contains(varName.lowercase())) {
                throw IllegalArgumentException("Cannot assign to reserved identifier '$varName'")
            }
            index = 2
            val expr = parseExpression(::peek, ::consume)
            var targetUnit: String? = null
            if (peek().type == TokenType.CONVERT_KEYWORD) {
                consume(TokenType.CONVERT_KEYWORD)
                targetUnit = consume(TokenType.IDENT).value
            }
            if (peek().type != TokenType.EOF) {
                throw IllegalArgumentException("Unexpected token '${peek().value}' after variable assignment")
            }
            return ParseResult(ParseKind.ASSIGNMENT, varName, expr, targetUnit)
        }

        // 3. Normal Expression or Conversion
        val expr = parseExpression(::peek, ::consume)
        if (peek().type == TokenType.CONVERT_KEYWORD) {
            consume(TokenType.CONVERT_KEYWORD)
            val unitTok = consume(TokenType.IDENT)
            if (peek().type != TokenType.EOF) {
                throw IllegalArgumentException("Unexpected token '${peek().value}' at end of conversion")
            }
            return ParseResult(ParseKind.CONVERSION, null, expr, unitTok.value)
        }

        if (peek().type != TokenType.EOF) {
            throw IllegalArgumentException("Unexpected token '${peek().value}' at position ${peek().pos + 1}")
        }

        return ParseResult(ParseKind.MATH, null, expr)
    }

    private fun parseExpression(peek: () -> Token, consume: (TokenType?, String?) -> Token): ASTNode {
        return parseAdditive(peek, consume)
    }

    private fun parseAdditive(peek: () -> Token, consume: (TokenType?, String?) -> Token): ASTNode {
        var left = parseMultiplicative(peek, consume)

        while (peek().type == TokenType.OPERATOR && (peek().value == "+" || peek().value == "-")) {
            val op = consume(null, null).value
            val right = parseMultiplicative(peek, consume)
            left = ASTNode.Binary(op, left, right)
        }
        return left
    }

    private fun parseMultiplicative(peek: () -> Token, consume: (TokenType?, String?) -> Token): ASTNode {
        var left = parseUnary(peek, consume)

        while (peek().type == TokenType.OPERATOR && (peek().value == "*" || peek().value == "/" || peek().value == "of")) {
            val op = consume(null, null).value
            val right = parseUnary(peek, consume)
            left = if (op == "of") {
                ASTNode.PercentOf(left, right)
            } else {
                ASTNode.Binary(op, left, right)
            }
        }
        return left
    }

    // '^' binds tighter than unary minus: -2^2 = -(2^2) = -4.
    // The exponent goes back through parseUnary so 2^-1 and 2^3^2 (right-assoc) work.
    private fun parsePower(peek: () -> Token, consume: (TokenType?, String?) -> Token): ASTNode {
        val left = parsePostfix(peek, consume)

        if (peek().type == TokenType.OPERATOR && peek().value == "^") {
            consume(null, null)
            val right = parseUnary(peek, consume)
            return ASTNode.Binary("^", left, right)
        }
        return left
    }

    private fun parseUnary(peek: () -> Token, consume: (TokenType?, String?) -> Token): ASTNode {
        val tok = peek()
        if (tok.type == TokenType.OPERATOR && (tok.value == "+" || tok.value == "-")) {
            consume(null, null)
            val arg = parseUnary(peek, consume)
            return ASTNode.Unary(tok.value, arg)
        }
        return parsePower(peek, consume)
    }

    private fun parsePostfix(peek: () -> Token, consume: (TokenType?, String?) -> Token): ASTNode {
        var node = parsePrimary(peek, consume)

        while (true) {
            val tok = peek()
            if (tok.type == TokenType.PERCENT) {
                consume(null, null)
                node = ASTNode.Percent(node)
            } else if (tok.type == TokenType.IDENT && UnitRegistry.isUnit(tok.value)) {
                consume(null, null)
                node = ASTNode.Quantity(node, tok.value)
            } else {
                break
            }
        }
        return node
    }

    private fun parsePrimary(peek: () -> Token, consume: (TokenType?, String?) -> Token): ASTNode {
        val tok = peek()

        if (tok.type == TokenType.NUMBER) {
            consume(null, null)
            return ASTNode.Number(BigDecimal(tok.value))
        }

        if (tok.type == TokenType.LPAREN) {
            consume(null, null)
            val inner = parseExpression(peek, consume)
            consume(TokenType.RPAREN, null)
            return inner
        }

        if (tok.type == TokenType.IDENT) {
            val name = tok.value
            consume(null, null)

            // Function call
            if (peek().type == TokenType.LPAREN) {
                consume(TokenType.LPAREN, null)
                val args = mutableListOf<ASTNode>()
                if (peek().type != TokenType.RPAREN) {
                    while (true) {
                        args.add(parseExpression(peek, consume))
                        if (peek().type == TokenType.COMMA) {
                            consume(TokenType.COMMA, null)
                        } else {
                            break
                        }
                    }
                }
                consume(TokenType.RPAREN, null)
                return ASTNode.FunctionCall(name.lowercase(), args)
            }

            // Constants
            val lower = name.lowercase()
            if (lower == "pi") {
                return ASTNode.Number(BigDecimal(Math.PI))
            }
            if (lower == "e") {
                return ASTNode.Number(BigDecimal(Math.E))
            }

            return ASTNode.Variable(name)
        }

        throw IllegalArgumentException("Unexpected token '${tok.value}' at position ${tok.pos + 1}")
    }

    fun evaluate(ast: ASTNode, ctx: EvalContext): EvalQuantity {
        return when (ast) {
            is ASTNode.Number -> EvalQuantity(ast.value, DIMENSIONLESS, originalValue = ast.value)

            is ASTNode.Variable -> {
                val lower = ast.name.lowercase()
                if (lower == "ans") {
                    ctx.ansQuantity?.let { return it }
                    ctx.ans?.let { return EvalQuantity(it, DIMENSIONLESS, originalValue = it) }
                    throw IllegalArgumentException("Previous result (ans) is not available")
                }

                ctx.constants[lower]?.let { c ->
                    if (c.unit != null && UnitRegistry.isUnit(c.unit)) {
                        val def = UnitRegistry.resolveUnit(c.unit)!!
                        val baseVal = def.toBase(c.value)
                        return EvalQuantity(baseVal, def.dimensions, c.unit, c.unit, originalValue = c.value)
                    }
                    return EvalQuantity(c.value, DIMENSIONLESS, c.unit, c.unit, originalValue = c.value)
                }

                ctx.variables[lower]?.let { v ->
                    if (v.unit != null && UnitRegistry.isUnit(v.unit)) {
                        val def = UnitRegistry.resolveUnit(v.unit)!!
                        val baseVal = def.toBase(v.value)
                        return EvalQuantity(baseVal, def.dimensions, v.unit, v.unit, originalValue = v.value)
                    }
                    return EvalQuantity(v.value, DIMENSIONLESS, v.unit, v.unit, originalValue = v.value)
                }

                // Standalone unit support (e.g. V * A or V^2 / Ω)
                if (UnitRegistry.isUnit(ast.name)) {
                    val def = UnitRegistry.resolveUnit(ast.name)!!
                    val one = BigDecimal.ONE
                    return EvalQuantity(def.toBase(one), def.dimensions, def.canonical, def.canonical, originalValue = one)
                }

                throw IllegalArgumentException("Undefined variable or constant: '${ast.name}'")
            }

            is ASTNode.Unary -> {
                val res = evaluate(ast.argument, ctx)
                if (ast.op == "-") {
                    res.copy(
                        value = res.value.negate(),
                        originalValue = res.originalValue?.negate()
                    )
                } else res
            }

            is ASTNode.Percent -> {
                val res = evaluate(ast.argument, ctx)
                res.copy(
                    value = res.value.divide(BigDecimal("100"), mc),
                    originalValue = res.originalValue?.divide(BigDecimal("100"), mc)
                )
            }

            is ASTNode.PercentOf -> {
                val p = evaluate(ast.percent, ctx)
                val b = evaluate(ast.base, ctx)
                b.copy(value = p.value.multiply(b.value, mc))
            }

            is ASTNode.Quantity -> {
                val inner = evaluate(ast.value, ctx)
                val def = UnitRegistry.resolveUnit(ast.unit)
                    ?: throw IllegalArgumentException("Unrecognized unit '${ast.unit}'")
                val baseVal = def.toBase(inner.value)
                EvalQuantity(
                    value = baseVal,
                    dimensions = def.dimensions,
                    unit = def.canonical,
                    preferredUnit = def.canonical,
                    originalValue = inner.value
                )
            }

            is ASTNode.Binary -> {
                val left = evaluate(ast.left, ctx)
                val right = evaluate(ast.right, ctx)

                when (ast.op) {
                    "+", "-" -> {
                        if (!left.dimensions.isDimensionless || !right.dimensions.isDimensionless) {
                            if (left.dimensions != right.dimensions) {
                                val leftName = KnownDimensions.get(left.dimensions)?.name ?: "unknown"
                                val rightName = KnownDimensions.get(right.dimensions)?.name ?: "unknown"
                                val action = if (ast.op == "+") "add" else "subtract"
                                throw IllegalArgumentException("Cannot $action quantities with different dimensions ($leftName vs $rightName)")
                            }
                        }
                        val resVal = if (ast.op == "+") left.value.add(right.value, mc) else left.value.subtract(right.value, mc)
                        EvalQuantity(
                            value = resVal,
                            dimensions = left.dimensions,
                            preferredUnit = left.preferredUnit ?: right.preferredUnit
                        )
                    }

                    "*" -> {
                        val resVal = left.value.multiply(right.value, mc)
                        val dims = left.dimensions + right.dimensions

                        var preferred = left.preferredUnit ?: right.preferredUnit
                        if (left.preferredUnit == "h" || right.preferredUnit == "h" || left.unit == "h" || right.unit == "h" || left.unit == "Wh" || right.unit == "Wh") {
                            preferred = "Wh"
                        }
                        val context = detectPhysicalContext("*", left.dimensions, right.dimensions, dims)

                        EvalQuantity(
                            value = resVal,
                            dimensions = dims,
                            preferredUnit = preferred,
                            contextDescription = context
                        )
                    }

                    "/" -> {
                        if (right.value.compareTo(BigDecimal.ZERO) == 0) {
                            throw ArithmeticException("Division by zero")
                        }
                        val resVal = left.value.divide(right.value, mc)
                        val dims = left.dimensions - right.dimensions
                        val context = detectPhysicalContext("/", left.dimensions, right.dimensions, dims)

                        EvalQuantity(
                            value = resVal,
                            dimensions = dims,
                            preferredUnit = left.preferredUnit,
                            contextDescription = context
                        )
                    }

                    "^" -> {
                        if (!right.dimensions.isDimensionless) {
                            throw IllegalArgumentException("Exponent must be a dimensionless number")
                        }
                        val power = right.value.toInt()
                        val resVal = BigDecimal(left.value.toDouble().pow(right.value.toDouble()))
                        val dims = left.dimensions * power
                        EvalQuantity(value = resVal, dimensions = dims)
                    }

                    else -> throw IllegalArgumentException("Unknown operator '${ast.op}'")
                }
            }

            is ASTNode.FunctionCall -> {
                val fnVal = evaluateFunction(ast.name, ast.args, ctx)
                EvalQuantity(value = fnVal, dimensions = DIMENSIONLESS)
            }
        }
    }

    private fun evaluateFunction(name: String, args: List<ASTNode>, ctx: EvalContext): BigDecimal {
        val fn = name.lowercase()
        fun evalArg(idx: Int) = evaluate(args[idx], ctx).value.toDouble()

        return when (fn) {
            "sqrt" -> {
                require(args.size == 1) { "sqrt() expects 1 argument" }
                val v = evalArg(0)
                require(v >= 0) { "Square root of a negative number" }
                BigDecimal(sqrt(v))
            }
            "abs" -> {
                require(args.size == 1) { "abs() expects 1 argument" }
                BigDecimal(abs(evalArg(0)))
            }
            "floor" -> {
                require(args.size == 1) { "floor() expects 1 argument" }
                BigDecimal(floor(evalArg(0)))
            }
            "ceil" -> {
                require(args.size == 1) { "ceil() expects 1 argument" }
                BigDecimal(ceil(evalArg(0)))
            }
            "round" -> {
                require(args.isNotEmpty() && args.size <= 2) { "round() expects 1 or 2 arguments" }
                val v = evalArg(0)
                val decimals = if (args.size == 2) evalArg(1).toInt() else 0
                val factor = 10.0.pow(decimals.toDouble())
                BigDecimal(round(v * factor) / factor)
            }
            "sin" -> {
                require(args.size == 1) { "sin() expects 1 argument" }
                val rad = if (ctx.angleMode == "DEG") Math.toRadians(evalArg(0)) else evalArg(0)
                BigDecimal(sin(rad))
            }
            "cos" -> {
                require(args.size == 1) { "cos() expects 1 argument" }
                val rad = if (ctx.angleMode == "DEG") Math.toRadians(evalArg(0)) else evalArg(0)
                BigDecimal(cos(rad))
            }
            "tan" -> {
                require(args.size == 1) { "tan() expects 1 argument" }
                val rad = if (ctx.angleMode == "DEG") Math.toRadians(evalArg(0)) else evalArg(0)
                BigDecimal(tan(rad))
            }
            "asin" -> {
                require(args.size == 1) { "asin() expects 1 argument" }
                val res = asin(evalArg(0))
                BigDecimal(if (ctx.angleMode == "DEG") Math.toDegrees(res) else res)
            }
            "acos" -> {
                require(args.size == 1) { "acos() expects 1 argument" }
                val res = acos(evalArg(0))
                BigDecimal(if (ctx.angleMode == "DEG") Math.toDegrees(res) else res)
            }
            "atan" -> {
                require(args.size == 1) { "atan() expects 1 argument" }
                val res = atan(evalArg(0))
                BigDecimal(if (ctx.angleMode == "DEG") Math.toDegrees(res) else res)
            }
            "log" -> {
                require(args.size == 1) { "log() expects 1 argument" }
                val v = evalArg(0)
                require(v > 0) { "Logarithm of non-positive number" }
                BigDecimal(log10(v))
            }
            "ln" -> {
                require(args.size == 1) { "ln() expects 1 argument" }
                val v = evalArg(0)
                require(v > 0) { "Natural logarithm of non-positive number" }
                BigDecimal(ln(v))
            }
            "exp" -> {
                require(args.size == 1) { "exp() expects 1 argument" }
                BigDecimal(exp(evalArg(0)))
            }
            "factorial" -> {
                require(args.size == 1) { "factorial() expects 1 argument" }
                val n = evalArg(0).toInt()
                require(n >= 0 && n <= 100) { "Factorial argument out of range (0-100)" }
                var result = BigDecimal.ONE
                for (k in 2..n) {
                    result = result.multiply(BigDecimal(k))
                }
                result
            }
            "min" -> {
                require(args.isNotEmpty()) { "min() requires at least 1 argument" }
                BigDecimal(args.indices.minOf { evalArg(it) })
            }
            "max" -> {
                require(args.isNotEmpty()) { "max() requires at least 1 argument" }
                BigDecimal(args.indices.maxOf { evalArg(it) })
            }
            "sum" -> {
                require(args.isNotEmpty()) { "sum() requires at least 1 argument" }
                BigDecimal(args.indices.sumOf { evalArg(it) })
            }
            "avg" -> {
                require(args.isNotEmpty()) { "avg() requires at least 1 argument" }
                val total = args.indices.sumOf { evalArg(it) }
                BigDecimal(total / args.size)
            }
            else -> throw IllegalArgumentException("Unknown function '$fn()'")
        }
    }

    fun execute(rawInput: String, ctx: EvalContext): CalculationResult {
        val (processed, wasPrepended) = preprocessInput(rawInput, ctx.ans != null)
        val tokens = tokenize(processed)
        val parseRes = parse(tokens)

        // 1. Constant Assignment: const name = expr [to unit]
        if (parseRes.kind == ParseKind.CONSTANT_ASSIGNMENT) {
            val evalRes = evaluate(parseRes.ast, ctx)
            val constName = parseRes.targetVar!!

            if (parseRes.targetUnit != null) {
                val targetDef = UnitRegistry.resolveUnit(parseRes.targetUnit)
                    ?: throw IllegalArgumentException("Unrecognized target unit '${parseRes.targetUnit}'")
                if (evalRes.dimensions != targetDef.dimensions) {
                    throw IllegalArgumentException("Cannot convert to '${parseRes.targetUnit}' - incompatible physical dimensions")
                }
                val converted = targetDef.fromBase(evalRes.value)
                ctx.constants[constName.lowercase()] = EvalVariable(converted, targetDef.symbol)
                val clean = cleanNumberFormat(converted, ctx.decimalPlaces)
                return CalculationResult(
                    resolvedInput = processed,
                    result = clean,
                    displayResult = "const $constName = $clean ${targetDef.symbol}",
                    numericResult = converted.toDouble(),
                    type = "assignment",
                    assignedConst = constName,
                    isConstant = true,
                    unit = targetDef.symbol
                )
            }

            val displayStr: String
            val unitStr: String?
            val storedVal: BigDecimal

            if (!evalRes.dimensions.isDimensionless) {
                if (evalRes.originalValue != null && evalRes.unit != null) {
                    val clean = cleanNumberFormat(evalRes.originalValue, ctx.decimalPlaces)
                    displayStr = "const $constName = $clean ${evalRes.unit}"
                    unitStr = evalRes.unit
                    storedVal = evalRes.originalValue
                } else {
                    val dimInfo = KnownDimensions.get(evalRes.dimensions)
                    val baseSymbol = dimInfo?.symbol ?: evalRes.unit ?: ""
                    val formatted = formatWithBestSIPrefix(evalRes.value, baseSymbol, evalRes.preferredUnit, ctx.decimalPlaces)
                    displayStr = "const $constName = ${formatted.display}"
                    unitStr = formatted.unitWithPrefix
                    storedVal = formatted.scaledValue
                }
            } else {
                val clean = cleanNumberFormat(evalRes.value, ctx.decimalPlaces)
                unitStr = evalRes.unit
                storedVal = evalRes.value
                displayStr = "const $constName = $clean${if (unitStr != null) " $unitStr" else ""}"
            }

            ctx.constants[constName.lowercase()] = EvalVariable(storedVal, unitStr)

            return CalculationResult(
                resolvedInput = processed,
                result = cleanNumberFormat(storedVal, ctx.decimalPlaces),
                displayResult = displayStr,
                numericResult = storedVal.toDouble(),
                type = "assignment",
                assignedConst = constName,
                isConstant = true,
                unit = unitStr
            )
        }

        // 2. Variable Assignment: name = expr [to unit]
        if (parseRes.kind == ParseKind.ASSIGNMENT) {
            val evalRes = evaluate(parseRes.ast, ctx)
            val varName = parseRes.targetVar!!

            if (parseRes.targetUnit != null) {
                val targetDef = UnitRegistry.resolveUnit(parseRes.targetUnit)
                    ?: throw IllegalArgumentException("Unrecognized target unit '${parseRes.targetUnit}'")
                if (evalRes.dimensions != targetDef.dimensions) {
                    throw IllegalArgumentException("Cannot convert to '${parseRes.targetUnit}' - incompatible physical dimensions")
                }
                val converted = targetDef.fromBase(evalRes.value)
                ctx.variables[varName.lowercase()] = EvalVariable(converted, targetDef.symbol)
                val clean = cleanNumberFormat(converted, ctx.decimalPlaces)
                return CalculationResult(
                    resolvedInput = processed,
                    result = clean,
                    displayResult = "$varName = $clean ${targetDef.symbol}",
                    numericResult = converted.toDouble(),
                    type = "assignment",
                    assignedVar = varName,
                    unit = targetDef.symbol
                )
            }

            val displayStr: String
            val unitStr: String?
            val storedVal: BigDecimal

            if (!evalRes.dimensions.isDimensionless) {
                if (evalRes.originalValue != null && evalRes.unit != null) {
                    val clean = cleanNumberFormat(evalRes.originalValue, ctx.decimalPlaces)
                    displayStr = "$varName = $clean ${evalRes.unit}"
                    unitStr = evalRes.unit
                    storedVal = evalRes.originalValue
                } else {
                    val dimInfo = KnownDimensions.get(evalRes.dimensions)
                    val baseSymbol = dimInfo?.symbol ?: evalRes.unit ?: ""
                    val formatted = formatWithBestSIPrefix(evalRes.value, baseSymbol, evalRes.preferredUnit, ctx.decimalPlaces)
                    displayStr = "$varName = ${formatted.display}"
                    unitStr = formatted.unitWithPrefix
                    storedVal = formatted.scaledValue
                }
            } else {
                val clean = cleanNumberFormat(evalRes.value, ctx.decimalPlaces)
                unitStr = evalRes.unit
                storedVal = evalRes.value
                displayStr = "$varName = $clean${if (unitStr != null) " $unitStr" else ""}"
            }

            ctx.variables[varName.lowercase()] = EvalVariable(storedVal, unitStr)

            return CalculationResult(
                resolvedInput = processed,
                result = cleanNumberFormat(storedVal, ctx.decimalPlaces),
                displayResult = displayStr,
                numericResult = storedVal.toDouble(),
                type = "assignment",
                assignedVar = varName,
                unit = unitStr,
                conversionInfo = evalRes.contextDescription
            )
        }

        // 3. Conversion: expr to unit
        if (parseRes.kind == ParseKind.CONVERSION) {
            val evalRes = evaluate(parseRes.ast, ctx)
            val target = parseRes.targetUnit!!
            val targetDef = UnitRegistry.resolveUnit(target)
                ?: throw IllegalArgumentException("Unrecognized target unit '$target'")

            if (evalRes.dimensions != targetDef.dimensions) {
                val fromName = KnownDimensions.get(evalRes.dimensions)?.name ?: "unknown quantity"
                throw IllegalArgumentException("Cannot convert $fromName to ${targetDef.name} (${targetDef.symbol}) - incompatible physical dimensions")
            }

            val converted = targetDef.fromBase(evalRes.value)
            val clean = cleanNumberFormat(converted, ctx.decimalPlaces)

            return CalculationResult(
                resolvedInput = processed,
                result = clean,
                displayResult = "$clean ${targetDef.symbol}",
                numericResult = converted.toDouble(),
                type = "conversion",
                unit = targetDef.symbol,
                targetUnit = targetDef.symbol,
                conversionInfo = evalRes.contextDescription
            )
        }

        // 4. Standard Math or Physical Calculation
        val evalRes = evaluate(parseRes.ast, ctx)

        // Store into Ans
        ctx.ans = evalRes.value
        ctx.ansQuantity = evalRes

        if (!evalRes.dimensions.isDimensionless) {
            val dimInfo = KnownDimensions.get(evalRes.dimensions)
            val baseSymbol = dimInfo?.symbol ?: evalRes.unit ?: ""
            val formatted = formatWithBestSIPrefix(evalRes.value, baseSymbol, evalRes.preferredUnit, ctx.decimalPlaces)

            return CalculationResult(
                resolvedInput = if (wasPrepended) processed else rawInput,
                result = formatted.display,
                displayResult = formatted.display,
                numericResult = formatted.scaledValue.toDouble(),
                type = "math",
                unit = formatted.unitWithPrefix,
                conversionInfo = evalRes.contextDescription ?: dimInfo?.contextDescription
            )
        }

        // Dimensionless scalar
        val clean = cleanNumberFormat(evalRes.value, ctx.decimalPlaces)
        val withUnit = if (evalRes.unit != null) "$clean ${evalRes.unit}" else clean

        return CalculationResult(
            resolvedInput = if (wasPrepended) processed else rawInput,
            result = clean,
            displayResult = withUnit,
            numericResult = evalRes.value.toDouble(),
            type = "math",
            unit = evalRes.unit,
            conversionInfo = evalRes.contextDescription
        )
    }
}
