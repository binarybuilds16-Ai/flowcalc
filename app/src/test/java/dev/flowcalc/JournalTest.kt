package dev.flowcalc

import org.json.JSONArray
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk=[34])
class JournalTest {
    @Test fun durableAndPaged() {
        val app = RuntimeEnvironment.getApplication()
        Journal(app).use { db ->
            for (i in 0..29) {
                val key = i.toString().padStart(16, '0')
                repeat(2) { db.put("""{"id":"$key","result":"$i"}""") }
            }
        }
        Journal(app).use { db ->
            val first = JSONArray(db.read("z", true))
            assertEquals(25, first.length())
            assertEquals("29", first.getJSONObject(0).getString("result"))
            val cursor = first.getJSONObject(24).getString("id")
            assertEquals(5, JSONArray(db.read(cursor, true)).length())
            assertEquals(1, JSONArray(db.read(cursor, false)).length())
            db.clear()
            assertEquals("[]", db.read("z", true))
        }
    }
}
