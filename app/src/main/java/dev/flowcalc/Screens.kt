package dev.flowcalc

import android.content.*
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts.CreateDocument
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.*
import androidx.compose.ui.platform.*
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.*
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.text.DateFormat
import java.util.Date
import kotlinx.coroutines.*

@Composable
private fun Page(content: @Composable ColumnScope.() -> Unit) {
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        content = content,
    )
}

@Composable
fun Scientific() {
    var expression by rememberSaveable { mutableStateOf("") }
    var degrees by rememberSaveable { mutableStateOf(true) }
    var answer by rememberSaveable { mutableStateOf("") }
    val places = LocalPlaces.current
    Page {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.weight(1f)) { Caption("Expression") }
            FilledTonalButton(
                onClick = {
                    degrees = !degrees
                    answer = ""
                }
            ) {
                Text(if (degrees) "DEG" else "RAD")
            }
        }
        OutlinedTextField(
            expression,
            {
                expression = it.take(200)
                answer = ""
            },
            Modifier.fillMaxWidth(),
            singleLine = true,
        )
        ResultCard(answer.ifEmpty { "0" })
        val pad =
            listOf(
                "sin cos tan asin acos atan",
                "log ln sqrt ^ ! inv",
                "( ) π e E ⌫",
                "7 8 9 ÷",
                "4 5 6 ×",
                "1 2 3 −",
                "AC 0 . +",
                "=",
            )
        pad.forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                row.split(" ").forEach { k ->
                    Surface(
                        modifier = Modifier.weight(1f).heightIn(min = 48.dp),
                        shape = RoundedCornerShape(14.dp),
                        color = if (k == "=") accent else MaterialTheme.colorScheme.surfaceVariant,
                        onClick = {
                            if (k == "=") {
                                answer =
                                    runCatching {
                                            val v = Science(expression, degrees).solve()
                                            val d =
                                                java.math.BigDecimal.valueOf(v)
                                                    .round(java.math.MathContext(15))
                                                    .stripTrailingZeros()
                                            if (
                                                d.precision() - d.scale() > 13 ||
                                                    d.signum() != 0 &&
                                                        d.setScale(
                                                                places,
                                                                java.math.RoundingMode.HALF_EVEN,
                                                            )
                                                            .signum() == 0
                                            )
                                                d.toString()
                                            else d.display(places)
                                        }
                                        .getOrElse { it.message ?: "Invalid expression" }
                            } else {
                                expression =
                                    when (k) {
                                        "AC" -> ""
                                        "⌫" -> expression.dropLast(1)
                                        else ->
                                            (expression + k + if (k.length > 1) "(" else "").take(
                                                200
                                            )
                                    }
                                answer = ""
                            }
                        },
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Text(
                                k,
                                fontSize = if (k.length > 1) 15.sp else 20.sp,
                                color = if (k == "=") MaterialTheme.colorScheme.onPrimary else ink,
                            )
                        }
                    }
                }
            }
        }
        Text(
            "Use × for multiplication, E for powers of ten and inv(x) for 1 ÷ x. Results are approximate."
        )
    }
}

@Composable
fun Converter(vm: FlowModel, money: Boolean) {
    var group by rememberSaveable { mutableStateOf("Length") }
    var value by rememberSaveable { mutableStateOf("1") }
    val cached by vm.rates.collectAsStateWithLifecycle()
    val rates =
        remember(cached) { runCatching { cached?.let { Currency.values(it.body) } }.getOrNull() }
    val options =
        if (money) Currency.majors + (rates?.keys.orEmpty() - Currency.majors).sorted()
        else Units.groups.getValue(group).keys.toList()
    var from by rememberSaveable(group) { mutableStateOf(options[0]) }
    var to by rememberSaveable(group) { mutableStateOf(options[1]) }
    if (money) LaunchedEffect(Unit) { vm.refresh() }
    val places = LocalPlaces.current
    Page {
        if (!money) Picker(group, Units.groups.keys.toList()) { group = it }
        OutlinedTextField(
            value,
            { value = it.take(500) },
            Modifier.fillMaxWidth(),
            label = { Text("Amount") },
            keyboardOptions =
                KeyboardOptions(
                    keyboardType = if (money) KeyboardType.Decimal else KeyboardType.Text
                ),
            singleLine = true,
        )
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Picker(from, options) { from = it }
            FilledTonalButton(
                onClick = {
                    val first = from
                    from = to
                    to = first
                }
            ) {
                Text("Swap")
            }
            Picker(to, options) { to = it }
        }
        Caption("Result")
        val result = runCatching {
            val x = decimal(value)
            val n =
                if (!money) Units.convert(x, group, from, to)
                else exchange(x, from, to, requireNotNull(rates) { "No rates available" })
            n.display(places) + " " + to
        }
        result.onSuccess { ResultCard(it) }.onFailure { Text(it.message ?: "Invalid amount") }
        if (money) RateInfo(vm, cached)
    }
}

private fun date(time: Long) =
    DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT).format(Date(time))

@Composable
private fun RateInfo(vm: FlowModel, r: Rates?) {
    val uri = LocalUriHandler.current
    val hosted = r?.body?.contains("frankfurter.dev") ?: BuildConfig.RATES_HOST.isNotEmpty()
    val provider = if (hosted) "Frankfurter" else "ExchangeRate-API"
    val loading by vm.loading.collectAsStateWithLifecycle()
    val status by vm.message.collectAsStateWithLifecycle()
    HorizontalDivider()
    TextButton(
        onClick = {
            runCatching {
                    uri.openUri(
                        if (hosted) "https://frankfurter.dev"
                        else "https://www.exchangerate-api.com"
                    )
                }
                .onFailure { vm.report("No browser available") }
        }
    ) {
        Text("Rates by $provider ↗")
    }
    if (r != null) {
        Text("Updated ${date(r.updated)}")
        if (System.currentTimeMillis() - r.updated > 172800000L)
            Text("Stale rates · Over 48 hours old", color = MaterialTheme.colorScheme.error)
    }
    if (loading) LinearProgressIndicator() else Text(status)
    Button(enabled = !loading, onClick = { vm.refresh(true) }) { Text("Refresh rates") }
    Text("Daily reference rates. Refresh at most once per hour.")
}

@Composable
fun Settings(vm: FlowModel) {
    val p by vm.prefs.collectAsStateWithLifecycle()
    Page {
        Caption("Appearance")
        Picker(p[themeKey] ?: "System", listOf("System", "Light", "Dark", "AMOLED")) {
            vm.set(themeKey, it)
        }
        Text("Maximum decimal places")
        Picker((p[placesKey] ?: 10).toString(), (0..10).map { it.toString() }) {
            vm.set(placesKey, it.toInt())
        }
        HorizontalDivider()
        Caption("Calculator keypad")
        listOf(hapticKey to "Haptic feedback", soundKey to "Key sounds", voiceKey to "Voice input")
            .forEach { (key, label) ->
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(label, Modifier.weight(1f))
                    Switch(p[key] ?: (key == hapticKey), { vm.set(key, it) })
                }
            }
        Text(
            "Voice uses your system speech recognizer, which may send audio online. Confirm the draft before tapping Add."
        )
        HorizontalDivider()
        Text(
            "On the tape, swipe the tools above the keypad for memory and New. Tap an entry to edit it."
        )
        Text("For + and −, percentages use the previous total. For × and ÷, 10% means 0.1.")
    }
}

@Composable
fun History(vm: FlowModel, back: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var exporting by rememberSaveable { mutableStateOf<String?>(null) }
    val file =
        rememberLauncherForActivityResult(CreateDocument("text/plain")) { uri ->
            val key = exporting
            if (uri != null && key != null)
                vm.export(key) { data ->
                    scope.launch {
                        try {
                            withContext(Dispatchers.IO) {
                                checkNotNull(ctx.contentResolver.openOutputStream(uri))
                                    .bufferedWriter()
                                    .use { it.write(data) }
                            }
                            vm.report("Export saved")
                        } catch (_: Exception) {
                            vm.report("Could not save file")
                        }
                    }
                }
        }
    var query by rememberSaveable { mutableStateOf("") }
    var asc by rememberSaveable { mutableStateOf(false) }
    var pages by remember(query, asc) { mutableStateOf(listOf<Pair<Long, String>>()) }
    val stream = remember(query, asc, pages) { vm.history(query, asc, pages.lastOrNull()) }
    val data by stream.collectAsStateWithLifecycle(initialValue = emptyList())
    var remove by rememberSaveable { mutableStateOf<String?>(null) }
    if (remove != null)
        AlertDialog(
            onDismissRequest = { remove = null },
            title = {
                Text(
                    if (remove == "*") "Clear all sessions, including the current tape?"
                    else "Delete this session?"
                )
            },
            text = { Text("This cannot be undone.") },
            confirmButton = {
                TextButton(
                    onClick = {
                        vm.switch(delete = remove)
                        pages = emptyList()
                        remove = null
                    }
                ) {
                    Text("Delete")
                }
            },
            dismissButton = { TextButton(onClick = { remove = null }) { Text("Cancel") } },
        )
    LazyColumn(Modifier.fillMaxSize()) {
        item {
            OutlinedTextField(
                query,
                { query = it.take(200) },
                Modifier.fillMaxWidth(),
                label = { Text("Search numbers") },
                singleLine = true,
            )
            Row(Modifier.horizontalScroll(rememberScrollState())) {
                TextButton(
                    onClick = {
                        vm.switch(new = true)
                        back()
                    }
                ) {
                    Text("New")
                }
                TextButton(onClick = { asc = !asc }) {
                    Text(if (asc) "Oldest first" else "Newest first")
                }
                TextButton(onClick = { remove = "*" }) { Text("Clear history") }
            }
            if (data.isEmpty()) Text("No matching sessions")
        }
        items(data.take(30), key = { it.uid }) { s ->
            Column(
                Modifier.fillMaxWidth()
                    .padding(vertical = 5.dp)
                    .background(MaterialTheme.colorScheme.surfaceVariant, RoundedCornerShape(20.dp))
                    .clickable {
                        vm.switch(s.uid)
                        back()
                    }
                    .padding(16.dp)
            ) {
                Caption(date(s.modified) + if (s.active) " · Current" else "")
                NumberText(s.result.toBigDecimal().display(LocalPlaces.current), 25)
                if (s.draft.isNotEmpty()) NumberText("Draft  ${s.op} ${s.draft}", 16)
                Row {
                    TextButton(onClick = { vm.export(s.uid) { ctx.share(it) } }) { Text("Share") }
                    TextButton(
                        onClick = {
                            exporting = s.uid
                            file.launch("FlowCalc-${s.modified}.txt")
                        }
                    ) {
                        Text("Export")
                    }
                    TextButton(onClick = { remove = s.uid }) { Text("Delete") }
                }
            }
        }
        item {
            Row {
                if (pages.isNotEmpty())
                    TextButton(onClick = { pages = pages.dropLast(1) }) { Text("Previous") }
                if (data.size > 30)
                    TextButton(onClick = { pages = pages + (data[29].modified to data[29].uid) }) {
                        Text("Next")
                    }
            }
        }
    }
}

@Composable
private fun ResultCard(value: String) {
    Surface(Modifier.fillMaxWidth(), color = accent.copy(.10f), shape = RoundedCornerShape(22.dp)) {
        Box(Modifier.padding(18.dp)) {
            androidx.compose.animation.Crossfade(value, label = "Result") {
                NumberText(it, 28, accent)
            }
        }
    }
}
