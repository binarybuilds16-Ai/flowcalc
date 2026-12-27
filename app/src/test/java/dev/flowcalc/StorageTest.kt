package dev.flowcalc

import android.content.Context
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.junit.*
import org.junit.Assert.*
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class StorageTest {
    private val context: Context
        get() = RuntimeEnvironment.getApplication()

    @Before
    fun reset() {
        context.deleteDatabase("flow.db")
    }

    @Test
    fun reopenAndPage() = runBlocking {
        var db = DatabaseFile.open(context)
        val repo = Repository(db)
        val blank = repo.load()
        val t = blank.press("9").press("×").press("4").press("Add").press("2")
        repo.save(blank, t)
        db.close()
        db = DatabaseFile.open(context)
        val restored = Repository(db)
        assertEquals(t, restored.load())
        val dao = db.ledger()
        repeat(35) { dao.save(Session(modified = 1, active = false)) }
        val page = dao.recent("", Long.MAX_VALUE, "").first()
        assertEquals(31, page.size)
        val next = dao.recent("", page[29].modified, page[29].uid).first()
        assertEquals(6, next.size)
        assertEquals(36, (page.take(30) + next).map { it.uid }.distinct().size)
        val key = dao.active()!!.uid
        restored.load(delete = key)
        assertTrue(dao.rows(key).isEmpty())
        db.close()
    }

    @Test
    fun migrateMemory() = runBlocking {
        context.openOrCreateDatabase("flow.db", 0, null).use { sql ->
            sql.execSQL(
                "CREATE TABLE Session(uid TEXT NOT NULL PRIMARY KEY, modified INTEGER NOT NULL, result TEXT NOT NULL, draft TEXT NOT NULL, op TEXT NOT NULL, active INTEGER NOT NULL)"
            )
            sql.execSQL("CREATE INDEX index_Session_modified_uid ON Session(modified,uid)")
            sql.execSQL(
                "CREATE TABLE Entry(uid TEXT NOT NULL PRIMARY KEY, session TEXT NOT NULL, ordinal INTEGER NOT NULL, op TEXT NOT NULL, raw TEXT NOT NULL, subtotal TEXT NOT NULL, FOREIGN KEY(session) REFERENCES Session(uid) ON DELETE CASCADE)"
            )
            sql.execSQL("CREATE UNIQUE INDEX index_Entry_session_ordinal ON Entry(session,ordinal)")
            sql.execSQL(
                "CREATE TABLE Rates(base TEXT NOT NULL PRIMARY KEY,body TEXT NOT NULL,updated INTEGER NOT NULL,fetched INTEGER NOT NULL)"
            )
            sql.execSQL("INSERT INTO Session VALUES ('a',1,'42','7','+',1)")
            sql.execSQL("INSERT INTO Entry VALUES ('b','a',0,'','42','42')")
            sql.version = 1
        }
        val db = DatabaseFile.open(context)
        val t = Repository(db).load()
        assertEquals("42", t.total.toPlainString())
        assertEquals("7", t.draft)
        assertEquals(0, t.memory.signum())
        db.close()
    }
}
