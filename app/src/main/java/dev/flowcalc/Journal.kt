package dev.flowcalc

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import org.json.JSONArray
import org.json.JSONObject

/** Private append-only ledger. IDs sort chronologically and cursors survive concurrent inserts. */
class Journal(context: Context) : SQLiteOpenHelper(context, "history.db", null, 1) {
    init { setWriteAheadLoggingEnabled(true) }
    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL("CREATE TABLE events(id TEXT PRIMARY KEY, payload TEXT NOT NULL)")
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        error("History migration required")
    }

    fun put(raw: String) {
        val key = JSONObject(raw).getString("id")
        require(key.matches(Regex("[0-9a-f-]{16,64}")))
        writableDatabase.execSQL("INSERT OR IGNORE INTO events VALUES (?,?)", arrayOf(key, raw))
    }

    fun read(key: String, page: Boolean): String {
        val sql = if (page) "SELECT payload FROM events WHERE id < ? ORDER BY id DESC LIMIT 25"
                  else "SELECT payload FROM events WHERE id = ?"
        val rows = JSONArray()
        readableDatabase.rawQuery(sql, arrayOf(key)).use {
            while (it.moveToNext()) rows.put(JSONObject(it.getString(0)))
        }
        return rows.toString()
    }

    fun clear() { writableDatabase.delete("events", null, null) }
}
