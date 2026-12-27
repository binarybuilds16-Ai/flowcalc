package dev.flowcalc

import kotlin.math.*

class Science(expression: String, private val deg: Boolean) {
    private val s = expression.trim().replace('×', '*').replace('÷', '/').replace('−', '-')
    private var i = 0

    private fun eat(c: Char): Boolean {
        if (s.getOrNull(i) != c) return false
        i++
        return true
    }

    private fun Double.valid() = also { require(isFinite()) { "Undefined or out of range" } }

    fun solve(): Double {
        require(s.length in 1..200) { "Enter up to 200 characters" }
        val value = sum()
        require(i == s.length) { "Unexpected symbol at ${i+1}" }
        return value.valid()
    }

    private fun sum(): Double {
        var v = product()
        while (true) v =
            when {
                eat('+') -> v + product()
                eat('-') -> v - product()
                else -> return v.valid()
            }
    }

    private fun product(): Double {
        var v = unary()
        while (true) v =
            when {
                eat('*') -> v * unary()
                eat('/') -> v / unary()
                else -> return v.valid()
            }
    }

    private fun unary(): Double {
        if (eat('-')) return -unary()
        if (eat('+')) return unary()
        var n = atom().valid()
        while (eat('!')) {
            require(n in 0.0..170.0 && floor(n) == n) { "Factorial requires 0–170 whole" }
            n = (2..n.toInt()).fold(1.0) { v, k -> v * k }
        }
        return (if (eat('^')) n.pow(unary()) else n).valid()
    }

    private fun atom(): Double {
        if (eat('π')) return PI
        if (eat('e')) return E
        val number = Regex("(?:[0-9]+[.]?[0-9]*|[.][0-9]+)(?:[Ee][+-]?[0-9]+)?").matchAt(s, i)
        if (number != null) {
            i += number.value.length
            return number.value.toDouble()
        }
        val start = i
        while (s.getOrNull(i)?.isLetter() == true) i++
        val fn = s.substring(start, i)
        require(eat('(')) { "Expected number or (" }
        val x = sum()
        require(eat(')')) { "Missing )" }
        val angle = if (deg) Math.toRadians(x) else x
        fun inverse(v: Double) = if (deg) Math.toDegrees(v) else v
        return when (fn) {
            "" -> x
            "sin" -> sin(angle)
            "cos" -> cos(angle)
            "tan" -> {
                require(abs(cos(angle)) > 1e-14) { "Undefined tangent" }
                tan(angle)
            }
            "asin" -> inverse(asin(x))
            "acos" -> inverse(acos(x))
            "atan" -> inverse(atan(x))
            "log" -> log10(x)
            "ln" -> ln(x)
            "sqrt" -> sqrt(x)
            "inv" -> 1 / x
            else -> error("Unknown function")
        }
    }
}
