package dev.flowcalc

import android.content.Context
import androidx.datastore.preferences.core.*
import androidx.datastore.preferences.preferencesDataStore
import androidx.room.*
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase
import kotlinx.coroutines.flow.Flow
import kotlinx.serialization.json.*
import okhttp3.ResponseBody
import retrofit2.Retrofit
import retrofit2.http.GET

val Context.preferences by preferencesDataStore("preferences")
val themeKey = stringPreferencesKey("theme")
val placesKey = intPreferencesKey("places")
val hapticKey = booleanPreferencesKey("haptic")
val soundKey = booleanPreferencesKey("sound")
val voiceKey = booleanPreferencesKey("voice")

@Entity(indices = [Index("modified", "uid")])
data class Session(
    @PrimaryKey val uid: String = id(),
    val modified: Long = System.currentTimeMillis(),
    val result: String = "0",
    val draft: String = "",
    val op: String = "+",
    val active: Boolean = true,
    @ColumnInfo(defaultValue = "'0'") val memory: String = "0",
)

@Entity(
    foreignKeys =
        [
            ForeignKey(
                entity = Session::class,
                parentColumns = ["uid"],
                childColumns = ["session"],
                onDelete = ForeignKey.CASCADE,
            )
        ],
    indices = [Index("session", "ordinal", unique = true)],
)
data class Entry(
    @PrimaryKey val uid: String,
    val session: String,
    val ordinal: Int,
    val op: String,
    val raw: String,
    val subtotal: String,
)

@Entity
data class Rates(
    @PrimaryKey val base: String = "USD",
    val body: String,
    val updated: Long,
    val fetched: Long,
)

@Dao
interface Ledger {
    @Query("SELECT * FROM Session WHERE active=1 LIMIT 1") suspend fun active(): Session?

    @Query("SELECT * FROM Session WHERE uid=:key") suspend fun get(key: String): Session

    @Query("SELECT * FROM Entry WHERE session=:key ORDER BY ordinal")
    suspend fun rows(key: String): List<Entry>

    @Query("UPDATE Session SET active=0 WHERE active=1") suspend fun detach()

    @Upsert suspend fun save(s: Session)

    @Upsert suspend fun write(e: List<Entry>)

    @Query("DELETE FROM Entry WHERE session=:key AND ordinal>=:n")
    suspend fun trim(key: String, n: Int)

    @Query("DELETE FROM Session WHERE uid=:key") suspend fun delete(key: String)

    @Query("DELETE FROM Session") suspend fun clear()

    @Query(
        """SELECT * FROM Session WHERE (result LIKE '%'||:q||'%' OR draft LIKE '%'||:q||'%'
        OR EXISTS (SELECT 1 FROM Entry WHERE session=Session.uid AND raw LIKE '%'||:q||'%'))
        AND (modified,uid)<(:stamp,:cursor) ORDER BY modified DESC,uid DESC LIMIT 31"""
    )
    fun recent(q: String, stamp: Long, cursor: String): Flow<List<Session>>

    @Query(
        """SELECT * FROM Session WHERE (result LIKE '%'||:q||'%' OR draft LIKE '%'||:q||'%'
        OR EXISTS (SELECT 1 FROM Entry WHERE session=Session.uid AND raw LIKE '%'||:q||'%'))
        AND (modified,uid)>(:stamp,:cursor) ORDER BY modified,uid LIMIT 31"""
    )
    fun oldest(q: String, stamp: Long, cursor: String): Flow<List<Session>>

    @Query("SELECT * FROM Rates LIMIT 1") suspend fun cache(): Rates?

    @Upsert suspend fun cache(r: Rates)
}

@Database(entities = [Session::class, Entry::class, Rates::class], version = 2)
abstract class DatabaseFile : RoomDatabase() {
    abstract fun ledger(): Ledger

    companion object {
        val migration =
            object : Migration(1, 2) {
                override fun migrate(db: SupportSQLiteDatabase) {
                    db.execSQL("ALTER TABLE Session ADD COLUMN memory TEXT NOT NULL DEFAULT '0'")
                }
            }

        fun open(c: Context) =
            Room.databaseBuilder(c, DatabaseFile::class.java, "flow.db")
                .addMigrations(migration)
                .build()
    }
}

class Repository(private val db: DatabaseFile) {
    val dao = db.ledger()
    private var key = ""

    suspend fun load(k: String? = null, new: Boolean = false, delete: String? = null): Tape =
        db.withTransaction {
            if (delete == "*") dao.clear() else if (delete != null) dao.delete(delete)
            val s =
                when {
                    new -> Session()
                    k != null -> dao.get(k)
                    else -> dao.active() ?: Session()
                }
            dao.detach()
            dao.save(s.copy(active = true))
            key = s.uid
            Tape(
                dao.rows(key).map { Line(it.op, it.raw, it.subtotal.toBigDecimal(), it.uid) },
                s.draft,
                s.op,
                s.memory.toBigDecimal(),
            )
        }

    suspend fun save(old: Tape, t: Tape) =
        db.withTransaction {
            dao.save(
                Session(
                    key,
                    result = t.total.toPlainString(),
                    draft = t.draft,
                    op = t.op,
                    memory = t.memory.toPlainString(),
                )
            )
            if (old.rows !== t.rows) {
                if (t.rows.size < old.rows.size) dao.trim(key, t.rows.size)
                val changed =
                    t.rows.mapIndexedNotNull { i, r ->
                        if (old.rows.getOrNull(i) == r) null
                        else Entry(r.key, key, i, r.op, r.raw, r.total.toPlainString())
                    }
                if (changed.isNotEmpty()) dao.write(changed)
            }
        }

    suspend fun export(uid: String) =
        db.withTransaction {
            val session = dao.get(uid)
            dao.rows(uid).joinToString("\n") { "${it.op} ${it.raw} = ${it.subtotal}" } +
                if (session.draft.isEmpty()) "" else "\nDraft ${session.op} ${session.draft}"
        }
}

interface Feed {
    @GET("v6/latest/USD") suspend fun fetch(): ResponseBody
}

object Currency {
    val api: Feed by lazy {
        val host = BuildConfig.RATES_HOST.ifEmpty { "open.er-api.com" }
        Retrofit.Builder().baseUrl("https://$host/").build().create(Feed::class.java)
    }
    val majors = listOf("USD", "INR", "EUR", "GBP", "AED", "SAR", "JPY")

    fun values(body: String): Map<String, java.math.BigDecimal> {
        val json = Json.parseToJsonElement(body).jsonObject
        require(
            json["result"]?.jsonPrimitive?.content == "success" &&
                json["base_code"]?.jsonPrimitive?.content == "USD"
        )
        val rates =
            json.getValue("rates").jsonObject.mapValues {
                it.value.jsonPrimitive.content.toBigDecimal().safe()
            }
        require(rates.keys.containsAll(majors) && rates.values.all { it.signum() > 0 })
        return rates
    }

    suspend fun refresh(): Rates {
        val body = api.fetch().use { it.string() }
        values(body)
        val time =
            Json.parseToJsonElement(body)
                .jsonObject
                .getValue("time_last_update_unix")
                .jsonPrimitive
                .long * 1000
        val now = System.currentTimeMillis()
        require(time in 1..now + 3600000)
        return Rates(body = body, updated = time, fetched = now)
    }
}
