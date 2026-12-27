package dev.flowcalc

import java.math.BigDecimal as D
import java.math.MathContext.DECIMAL128
import java.util.UUID

fun id() = UUID.randomUUID().toString()

fun D.safe(): D {
    require(precision() <= 500 && scale() in -500..500 && precision() - scale() <= 500) {
        "Number too large or small"
    }
    return stripTrailingZeros()
}

fun decimal(s: String): D {
    require(s.length <= 1002 && s.matches(Regex("-?(?:[0-9]+[.]?[0-9]*|[.][0-9]+)"))) {
        "Enter a decimal number"
    }
    return D(s).safe()
}

fun D.over(d: D): D {
    require(d.signum() != 0) { "Cannot divide by zero" }
    return divide(d, DECIMAL128)
}

object Percent {
    fun value(base: D, op: String, p: D) =
        (if (op == "+" || op == "−") base * p else p).movePointLeft(2)
}

data class Line(val op: String, val raw: String, val total: D = D.ZERO, val key: String = id())

data class Tape(
    val rows: List<Line> = emptyList(),
    val draft: String = "",
    val op: String = "+",
    val memory: D = D.ZERO,
) {
    val total
        get() = rows.lastOrNull()?.total ?: D.ZERO

    private fun operand(base: D, line: Line): D {
        val n = decimal(line.raw.removeSuffix("%"))
        return if (line.raw.endsWith("%")) Percent.value(base, line.op, n) else n
    }

    private fun apply(base: D, line: Line): Line {
        val v = operand(base, line)
        val result =
            when (line.op) {
                "" -> v
                "+" -> base + v
                "−" -> base - v
                "×" -> base * v
                "÷" -> base.over(v)
                else -> error("Unknown operation")
            }
        return line.copy(total = result.safe())
    }

    fun edit(index: Int, s: String): Tape {
        val list = rows.toMutableList()
        list[index] = list[index].copy(raw = s)
        for (i in index..list.lastIndex) list[i] =
            apply(list.getOrNull(i - 1)?.total ?: D.ZERO, list[i])
        return copy(rows = list)
    }

    fun press(k: String): Tape =
        when (k) {
            "+",
            "−",
            "×",
            "÷",
            "Add" ->
                if (draft.isEmpty()) {
                    if (k == "Add") this else copy(op = k)
                } else
                    copy(
                        rows = rows + apply(total, Line(if (rows.isEmpty()) "" else op, draft)),
                        draft = "",
                        op = if (k == "Add") "+" else k,
                    )
            "AC" -> Tape(memory = memory)
            "⌫" -> copy(draft = draft.dropLast(1))
            "±" -> copy(draft = if (draft.startsWith("-")) draft.drop(1) else "-$draft")
            "%" ->
                if (draft.endsWith("%")) copy(draft = draft.dropLast(1))
                else {
                    decimal(draft)
                    copy(draft = draft + "%")
                }
            "MC" -> copy(memory = D.ZERO)
            "MR" -> copy(draft = memory.toPlainString())
            "M+",
            "M−" -> {
                val n =
                    if (draft.isEmpty()) total
                    else operand(total, Line(if (rows.isEmpty()) "" else op, draft))
                copy(memory = (if (k == "M+") memory + n else memory - n).safe())
            }
            else -> {
                require(k in listOf(".", "00") || (k.length == 1 && k[0] in '0'..'9'))
                if (draft.endsWith("%") || draft.length >= 500 || (k == "." && '.' in draft)) this
                else copy(draft = draft + (if (k == "." && draft in listOf("", "-")) "0." else k))
            }
        }
}

object Units {
    val groups =
        mapOf(
                "Length" to
                    "m:1 km:1000 cm:0.01 mm:0.001 in:0.0254 ft:0.3048 yd:0.9144 mi:1609.344",
                "Mass" to "kg:1 g:0.001 mg:0.000001 lb:0.45359237 oz:0.028349523125 t:1000",
                "Temperature" to "°C:1 °F:1 K:1",
                "Area" to "m²:1 km²:1000000 cm²:0.0001 ft²:0.09290304 acre:4046.8564224 ha:10000",
                "Volume" to "L:1 mL:0.001 m³:1000 US-gal:3.785411784 US-fl-oz:0.0295735295625",
                "Speed" to "m/s:3600 km/h:1000 mph:1609.344 knot:1852",
                "Time" to "s:1 min:60 h:3600 ms:0.001 day:86400 week:604800",
                "Digital storage" to
                    "B:8 bit:1 KB:8000 MB:8000000 GB:8000000000 TB:8000000000000 KiB:8192 MiB:8388608 GiB:8589934592 TiB:8796093022208",
            )
            .mapValues { (_, s) ->
                s.split(" ").associate { it.substringBefore(":") to D(it.substringAfter(":")) }
            }

    fun convert(x: D, g: String, a: String, b: String): D {
        val factors = groups.getValue(g)
        if (g != "Temperature") return exchange(x, b, a, factors)
        val c =
            when (a) {
                "°F" -> (x - D(32)).multiply(D(5)).over(D(9))
                "K" -> x - D("273.15")
                else -> x
            }
        require(c >= D("-273.15")) { "Below absolute zero" }
        return when (b) {
            "°F" -> c.multiply(D("1.8")) + D(32)
            "K" -> c + D("273.15")
            else -> c
        }
    }
}

fun exchange(x: D, a: String, b: String, r: Map<String, D>) =
    (x * r.getValue(b)).over(r.getValue(a)).safe()
