package dev.flowcalc

import android.app.Application
import androidx.datastore.preferences.core.*
import androidx.lifecycle.*
import kotlinx.coroutines.*
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.*

class FlowModel(app: Application) : AndroidViewModel(app) {
    private val store = app.preferences
    val prefs =
        store.data
            .catch { emit(emptyPreferences()) }
            .stateIn(viewModelScope, SharingStarted.Eagerly, emptyPreferences())

    fun <T> set(key: Preferences.Key<T>, value: T) {
        viewModelScope.launch {
            try {
                store.edit { it[key] = value }
            } catch (_: Exception) {
                report("Could not save setting")
            }
        }
    }

    private val db = DatabaseFile.open(app)
    private val repo = Repository(db)
    private val previous = ArrayDeque<Tape>()
    private val future = ArrayDeque<Tape>()
    private val jobs = Channel<suspend () -> Unit>(Channel.UNLIMITED)
    private val _tape = MutableStateFlow<Tape?>(null)
    val tape = _tape.asStateFlow()
    val messages = Channel<String>(Channel.UNLIMITED)

    fun report(s: String) {
        messages.trySend(s)
    }

    init {
        viewModelScope.launch(Dispatchers.IO) {
            for (job in jobs) try {
                job()
            } catch (e: Exception) {
                report(
                    if (e is IllegalArgumentException) e.message ?: "Invalid input"
                    else "Storage unavailable. Change was not saved."
                )
            }
        }
        switch()
    }

    fun switch(uid: String? = null, new: Boolean = false, delete: String? = null) {
        jobs.trySend {
            _tape.value = repo.load(uid, new, delete)
            previous.clear()
            future.clear()
        }
    }

    fun press(k: String, index: Int? = null, voice: String? = null) {
        jobs.trySend {
            val old = _tape.value ?: return@trySend
            val next =
                when {
                    index != null -> old.edit(index, k)
                    voice != null -> {
                        decimal(voice)
                        old.copy(draft = voice)
                    }
                    k == "Undo" -> previous.lastOrNull() ?: return@trySend report("Nothing to undo")
                    k == "Redo" -> future.lastOrNull() ?: return@trySend report("Nothing to redo")
                    else -> old.press(k)
                }
            if (next == old) return@trySend
            repo.save(old, next)
            when (k) {
                "Undo" -> {
                    previous.removeLast()
                    future.addLast(old)
                }
                "Redo" -> {
                    future.removeLast()
                    previous.addLast(old)
                }
                else -> {
                    future.clear()
                    if (old.rows !== next.rows || k == "AC" || old.memory != next.memory) {
                        previous.addLast(
                            if (next.rows.size > old.rows.size) old.copy(draft = "") else old
                        )
                        if (previous.size > 50) previous.removeFirst()
                    }
                }
            }
            _tape.value = next
        }
    }

    fun history(q: String, asc: Boolean, cursor: Pair<Long, String>?) =
        if (asc) repo.dao.oldest(q, cursor?.first ?: 0, cursor?.second ?: "")
        else repo.dao.recent(q, cursor?.first ?: Long.MAX_VALUE, cursor?.second ?: "")

    fun export(uid: String, send: (String) -> Unit) {
        viewModelScope.launch {
            try {
                send(repo.export(uid).ifBlank { "0" })
            } catch (_: Exception) {
                report("Unable to export")
            }
        }
    }

    val rates = MutableStateFlow<Rates?>(null)
    val loading = MutableStateFlow(false)
    val message = MutableStateFlow("")
    private var lastAttempt = 0L

    fun refresh(force: Boolean = false) {
        if (!loading.compareAndSet(false, true)) return
        viewModelScope.launch(Dispatchers.IO) {
            try {
                val saved = repo.dao.cache()
                rates.value = saved
                val now = System.currentTimeMillis()
                if (!force && saved != null && now - saved.fetched in 0 until 86400000L)
                    return@launch
                if (now - lastAttempt in 0 until 30000L && lastAttempt > (saved?.fetched ?: 0L)) {
                    message.value = "Please wait 30 seconds before retrying"
                    return@launch
                }
                if (saved != null && now - saved.fetched in 0 until 3600000L) {
                    message.value = "Refresh limited to once per hour"
                    return@launch
                }
                lastAttempt = now
                val fresh = Currency.refresh()
                require(saved == null || fresh.updated >= saved.updated)
                repo.dao.cache(fresh)
                rates.value = fresh
                message.value = "Rates checked"
            } catch (_: Exception) {
                message.value =
                    if (rates.value == null) "Rates unavailable. Check connection."
                    else "Refresh failed. Using saved rates."
            } finally {
                loading.value = false
            }
        }
    }
}
