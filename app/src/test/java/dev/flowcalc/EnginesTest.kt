package dev.flowcalc

import org.junit.Assert.*
import org.junit.Test

class EnginesTest {
    private fun tape(keys: String) =
        keys.split(" ").fold(Tape()) { t, k ->
            if (k.first().isDigit()) t.copy(draft = k) else t.press(k)
        }

    @Test
    fun replayHundredThousandAndOneEntries() {
        val rows = List(100_001) { i ->
            val op = if (i == 0) "" else if (i % 2 == 0) "−" else "+"
            Line(op, if (i % 2 == 0) "0.01" else "0.03", key = i.toString())
        }
        val original = Tape(rows).edit(0, "1.25")
        assertEquals("1001.25", original.total.toPlainString())
        val revised = original.edit(1, "10.03")
        assertEquals("1011.25", revised.total.toPlainString())
        assertEquals("100000", revised.rows.last().key)
    }

    @Test
    fun replay() {
        val t = tape("1000 + 500 − 200 × 2 Add")
        assertEquals("2600", t.total.toPlainString())
        val edited = t.edit(1, "800")
        assertEquals(
            listOf("1000", "1800", "1600", "3200"),
            edited.rows.map { it.total.toPlainString() },
        )
        assertEquals(t.rows.last().key, edited.rows.last().key)
    }

    @Test
    fun percent() {
        val t = tape("100 + 10% − 20% × 50% Add")
        assertEquals("44", t.total.toPlainString())
        assertEquals("88", t.edit(0, "200").total.toPlainString())
        assertEquals("40", tape("10 ÷ 25% Add").total.toPlainString())
    }

    @Test
    fun decimals() {
        assertEquals("0.3", tape("0.1 + 0.2 Add").total.toPlainString())
        assertEquals(34, tape("1 ÷ 3 Add").total.precision())
        assertEquals("-2", tape("2 ± Add").total.toPlainString())
        assertEquals("0.", Tape().press(".").press(".").draft)
    }

    @Test
    fun operatorReplacement() {
        val t = tape("10 + − 3 Add Add")
        assertEquals(2, t.rows.size)
        assertEquals("7", t.total.toPlainString())
    }

    @Test
    fun rollback() {
        val t = tape("10 + 5 ÷ 10% Add")
        assertTrue(runCatching { t.edit(2, "0%") }.isFailure)
        assertEquals("0", t.edit(1, "-10").total.toPlainString())
        assertEquals("150", t.total.toPlainString())
        assertTrue(runCatching { tape("1 ÷ 0 Add") }.isFailure)
    }

    @Test
    fun memory() {
        assertEquals("12", tape("12 M+ AC MR Add").total.toPlainString())
    }

    @Test
    fun science() {
        assertEquals(508.0, Science("2^3^2-2^2", true).solve(), 0.0)
        assertEquals(125.0, Science("5!+sin(90)+sqrt(16)", true).solve(), 1e-12)
        assertEquals(0.01, Science("1E-2", false).solve(), 1e-12)
        for (s in listOf("tan(90)", "(-1)!", "sqrt(-1)", "1/0", "3+", "171!")) assertTrue(
            runCatching { Science(s, true).solve() }.isFailure
        )
    }

    @Test
    fun conversions() {
        fun check(g: String, x: String, a: String, b: String, y: String) =
            assertEquals(0, Units.convert(decimal(x), g, a, b).compareTo(decimal(y)))
        check("Temperature", "32", "°F", "K", "273.15")
        check("Speed", "36", "km/h", "m/s", "10")
        check("Length", "1", "mi", "m", "1609.344")
        check("Digital storage", "1", "KiB", "B", "1024")
        check("Mass", "1", "kg", "g", "1000")
        check("Volume", "1", "L", "mL", "1000")
        check("Area", "1", "ha", "m²", "10000")
        check("Time", "2", "h", "min", "120")
        assertEquals(
            "4",
            exchange(decimal("2"), "a", "b", mapOf("a" to decimal("3"), "b" to decimal("6")))
                .toPlainString(),
        )
    }

    @Test
    fun currencyFeed() {
        val body =
            """{"result":"success","base_code":"USD","rates":{"USD":1,"EUR":0.94,"INR":85.2,"AED":3.67,"SAR":3.75,"JPY":150,"GBP":0.8}}"""
        val rates = Currency.values(body)
        assertEquals("106.5", exchange(decimal("1"), "GBP", "INR", rates).toPlainString())
        assertTrue(runCatching { Currency.values(body.replace("85.2", "0")) }.isFailure)
        assertTrue(runCatching { Currency.values("{}") }.isFailure)
    }

    @Test
    fun keypad() {
        val t =
            Tape().press("9").press("00").press("⌫").press("±").press("M+").press("AC").press("MR")
        assertEquals("-90", t.draft)
        assertEquals("0", t.press("M−").press("MR").draft)
        assertEquals("0", t.press("MC").press("MR").draft)
        assertEquals("9", tape("10 − 10 % Add").total.toPlainString())
        assertEquals("10", tape("10 % % Add").total.toPlainString())
    }
}
