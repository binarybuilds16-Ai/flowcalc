package dev.flowcalc

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import java.util.concurrent.TimeUnit
import kotlinx.serialization.json.*
import okhttp3.OkHttpClient
import okhttp3.Request

// Only fixed provider endpoints are contacted. The packaged client retains its last good quotes.
object MarketFeeds {
    private val http =
        OkHttpClient.Builder().callTimeout(12, TimeUnit.SECONDS).followRedirects(false).build()
    private val codes = setOf("INR", "EUR", "GBP", "AED", "SAR", "JPY", "CAD", "AUD", "CHF")
    private val cache = mutableMapOf<String, Pair<Long, String>>()

    fun get(path: String): String {
        val gold = path == "api/gold"
        val url =
            when (path) {
                "api/gold" -> "https://api.gold-api.com/price/XAU"
                "v6/latest/USD" -> "https://api.frankfurter.dev/v2/rates?base=USD"
                else -> error("Unknown feed")
            }
        val now = Instant.now().epochSecond
        synchronized(cache) {
            cache[path]?.let { (at, json) ->
                if (now - at in 0 until (if (gold) 60L else 3600L)) return json
            }
        }
        val request = Request.Builder().url(url).header("Accept", "application/json").build()
        val raw =
            http.newCall(request).execute().use {
                check(it.isSuccessful)
                it.body()!!.string()
            }
        val result = normalize(gold, raw, now)
        synchronized(cache) { cache[path] = now to result }
        return result
    }

    private fun JsonObject.field(key: String) = getValue(key).jsonPrimitive.content

    private fun price(raw: String) =
        raw.toBigDecimal()
            .also { require(it.signum() > 0 && it.precision() <= 30 && it.scale() in -5..24) }
            .toPlainString()

    fun normalize(gold: Boolean, raw: String, now: Long): String {
        val payload = Json.parseToJsonElement(raw)
        return buildJsonObject {
                put("fetched", now)
                if (gold) {
                    val quote = payload.jsonObject
                    require(quote.field("currency") == "USD" && quote.field("symbol") == "XAU")
                    val time = Instant.parse(quote.field("updatedAt")).epochSecond
                    require(time in 1..now + 300)
                    put("provider", "gold-api.com")
                    put("symbol", "XAU")
                    put("currency", "USD")
                    put("usd_per_troy_ounce", price(quote.field("price")))
                    put("time_last_update_unix", time)
                } else {
                    val rates = mutableMapOf("USD" to "1")
                    val dates = mutableMapOf<String, Long>()
                    for (element in payload.jsonArray) {
                        val row = element.jsonObject
                        val code = row.field("quote")
                        if (code !in codes || row.field("base") != "USD") continue
                        rates[code] = price(row.field("rate"))
                        dates[code] =
                            LocalDate.parse(row.field("date"))
                                .atStartOfDay()
                                .toEpochSecond(ZoneOffset.UTC)
                    }
                    require(dates.keys == codes && dates.values.max() <= now + 300)
                    put("base_code", "USD")
                    put("provider", "frankfurter.dev")
                    put("result", "success")
                    put("time_last_update_unix", dates.values.min())
                    putJsonObject("rates") { rates.forEach { (key, value) -> put(key, value) } }
                    putJsonObject("observations") {
                        dates.forEach { (key, value) -> put(key, value) }
                    }
                }
            }
            .toString()
    }
}
