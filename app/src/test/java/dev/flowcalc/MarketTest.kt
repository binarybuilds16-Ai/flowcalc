package dev.flowcalc

import org.junit.Assert.*
import org.junit.Test

class MarketTest {
    @Test
    fun rateAdapters() {
        val time = 1704067200L
        val gold =
            """{"currency":"USD","symbol":"XAU","price":3110.34768,"updatedAt":"2024-01-01T00:00:00Z"}"""
        assertTrue(MarketFeeds.normalize(true, gold, time).contains("3110.34768"))
        assertTrue(
            runCatching { MarketFeeds.normalize(true, gold.replace("USD", "GBP"), time) }.isFailure
        )
        val feed =
            "INR EUR GBP AED SAR JPY CAD AUD CHF".split(" ").joinToString(",", "[", "]") {
                """{"base":"USD","quote":"$it","date":"2024-01-01","rate":1.25}"""
            }
        assertEquals(
            "1.25",
            Currency.values(MarketFeeds.normalize(false, feed, time))["INR"].toString(),
        )
        assertTrue(runCatching { MarketFeeds.normalize(false, "[]", time) }.isFailure)
    }
}
