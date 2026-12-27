package dev.flowcalc

import android.content.*
import android.os.Bundle
import android.speech.RecognizerIntent
import android.widget.Toast
import androidx.activity.*
import androidx.activity.compose.*
import androidx.activity.result.contract.ActivityResultContracts.*
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.*
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.*
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.*
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.math.BigDecimal
import java.text.DecimalFormat
import java.text.DecimalFormatSymbols
import java.util.Locale

class MainActivity : ComponentActivity() {
    private val model by viewModels<FlowModel>()

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        enableEdgeToEdge()
        setContent { FlowApp(model) }
    }
}

val ink
    @Composable get() = MaterialTheme.colorScheme.onSurface
val accent
    @Composable get() = MaterialTheme.colorScheme.primary
val LocalPlaces = staticCompositionLocalOf { 10 }

fun BigDecimal.display(places: Int): String {
    val f = DecimalFormat("#,##0", DecimalFormatSymbols(Locale.US))
    f.maximumFractionDigits = places
    f.roundingMode = java.math.RoundingMode.HALF_EVEN
    return f.format(this)
}

fun Context.share(value: String) {
    startActivity(
        Intent.createChooser(
            Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_TEXT, value)
            },
            "Share FlowCalc",
        )
    )
}

@Composable
fun FlowApp(vm: FlowModel) {
    val p by vm.prefs.collectAsStateWithLifecycle()
    val theme = p[themeKey] ?: "System"
    val dark = theme == "Dark" || theme == "AMOLED" || (theme == "System" && isSystemInDarkTheme())
    val colors =
        if (dark)
            darkColorScheme(
                primary = Color(0xffb5baff),
                onPrimary = Color(0xff161944),
                surface = if (theme == "AMOLED") Color.Black else Color(0xff101123),
                onSurface = Color(0xfff5f5ff),
                surfaceVariant = Color(0xff20223a),
            )
        else
            lightColorScheme(
                primary = Color(0xff4742cf),
                onPrimary = Color.White,
                surface = Color(0xfff8f8ff),
                onSurface = Color(0xff151630),
                surfaceVariant = Color(0xffecedfa),
            )
    val context = LocalContext.current
    LaunchedEffect(vm) {
        for (s in vm.messages) Toast.makeText(context, s, Toast.LENGTH_SHORT).show()
    }
    SideEffect {
        val style = if (dark) SystemBarStyle.dark(0) else SystemBarStyle.light(0, 0)
        (context as? ComponentActivity)?.enableEdgeToEdge(style, style)
    }
    var page by rememberSaveable { mutableStateOf("Calculator") }
    BackHandler(page != "Calculator") { page = "Calculator" }
    MaterialTheme(colorScheme = colors) {
        CompositionLocalProvider(LocalPlaces provides (p[placesKey] ?: 10)) {
            Surface(Modifier.fillMaxSize()) {
                Column(Modifier.safeDrawingPadding().imePadding().padding(horizontal = 16.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            painterResource(R.drawable.flow),
                            null,
                            Modifier.size(30.dp),
                            tint = Color.Unspecified,
                        )
                        Text(
                            "  FlowCalc - Smart Calculator",
                            fontSize = 21.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.weight(1f),
                        )
                        Picker(
                            page,
                            listOf(
                                "Calculator",
                                "Scientific",
                                "Currency",
                                "Units",
                                "History",
                                "Settings",
                            ),
                        ) {
                            page = it
                        }
                    }
                    Crossfade(page, label = "Mode") { route ->
                        when (route) {
                            "Calculator" -> Calculator(vm, p[voiceKey] == true)
                            "Scientific" -> Scientific()
                            "Units" -> Converter(vm, false)
                            "Currency" -> Converter(vm, true)
                            "History" -> History(vm) { page = "Calculator" }
                            "Settings" -> Settings(vm)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun Picker(label: String, options: List<String>, pick: (String) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Box {
        TextButton(onClick = { open = true }) { Text("$label  ▾") }
        DropdownMenu(open, { open = false }) {
            options.forEach {
                DropdownMenuItem(
                    text = { Text(it) },
                    onClick = {
                        open = false
                        pick(it)
                    },
                )
            }
        }
    }
}

@Composable
fun NumberText(s: String, size: Int = 20, color: Color = ink) {
    Text(
        s,
        Modifier.horizontalScroll(rememberScrollState()),
        color,
        fontSize = size.sp,
        maxLines = 1,
        style = TextStyle(fontFeatureSettings = "tnum"),
    )
}

@Composable
fun Caption(s: String) {
    Text(
        s.uppercase(),
        fontSize = 11.sp,
        letterSpacing = 1.6.sp,
        color = ink.copy(.72f),
        fontWeight = FontWeight.Bold,
    )
}

@Composable
private fun Calculator(vm: FlowModel, voice: Boolean) {
    val current by vm.tape.collectAsStateWithLifecycle()
    val t = current
    if (t == null) {
        TextButton(onClick = { vm.switch() }) { Text("Loading tape · Retry") }
        return
    }
    var edit by rememberSaveable { mutableStateOf<String?>(null) }
    val index = t.rows.indexOfFirst { it.key == edit }
    if (index >= 0)
        NumberDialog("Edit entry ${index+1}", t.rows[index].raw, { edit = null }) {
            vm.press(it, index)
            edit = null
        }
    BoxWithConstraints(Modifier.fillMaxSize()) {
        if (maxWidth > maxHeight && maxWidth >= 560.dp) {
            Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                Column(Modifier.weight(1f).verticalScroll(rememberScrollState())) {
                    TapeView(vm, t, Modifier.height(170.dp)) { edit = it }
                }
                Column(Modifier.weight(1f).verticalScroll(rememberScrollState())) {
                    Keypad(vm, t, voice, 50)
                }
            }
        } else {
            val height = (maxHeight.value / 12).toInt().coerceIn(48, 76)
            val short = maxHeight.value < 530 * LocalDensity.current.fontScale
            Column(
                if (short) Modifier.verticalScroll(rememberScrollState())
                else Modifier.fillMaxSize()
            ) {
                TapeView(vm, t, if (short) Modifier.height(170.dp) else Modifier.weight(1f)) {
                    edit = it
                }
                Keypad(vm, t, voice, height)
            }
        }
    }
}

@Composable
private fun TapeView(vm: FlowModel, t: Tape, modifier: Modifier, edit: (String) -> Unit) {
    val places = LocalPlaces.current
    val ctx = LocalContext.current
    val list = rememberLazyListState()
    LaunchedEffect(t.rows.size) { if (t.rows.isNotEmpty()) list.scrollToItem(t.rows.lastIndex) }
    Column(
        Modifier.fillMaxWidth()
            .background(
                Brush.horizontalGradient(listOf(accent.copy(.14f), accent.copy(.035f))),
                RoundedCornerShape(24.dp),
            )
            .padding(horizontal = 16.dp)
            .padding(bottom = 6.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.weight(1f)) { Caption("Running total") }
            TextButton(
                onClick = {
                    ctx.getSystemService(android.content.ClipboardManager::class.java)
                        ?.setPrimaryClip(ClipData.newPlainText("Total", t.total.toPlainString()))
                }
            ) {
                Text("Copy")
            }
            TextButton(onClick = { ctx.share(t.total.toPlainString()) }) { Text("Share") }
        }
        AnimatedContent(
            t.total.display(places),
            transitionSpec = {
                (slideInVertically(tween(165)) { it / 4 } + fadeIn(tween(165))) togetherWith
                    fadeOut(tween(90))
            },
            label = "Running total",
        ) { number ->
            NumberText(number, 42, accent)
        }
    }
    Surface(
        modifier.fillMaxWidth().padding(vertical = 8.dp),
        shape = RoundedCornerShape(22.dp),
        color = MaterialTheme.colorScheme.surfaceVariant,
    ) {
        if (t.rows.isEmpty())
            Box(contentAlignment = Alignment.Center) {
                Text("Enter a number to begin", color = ink.copy(.7f))
            }
        else
            LazyColumn(state = list) {
                itemsIndexed(t.rows, key = { _, r -> r.key }) { i, r ->
                    Row(
                        Modifier.fillMaxWidth()
                            .animateItem()
                            .clickable { edit(r.key) }
                            .heightIn(min = 48.dp)
                            .padding(horizontal = 14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            (i + 1).toString().padStart(2, '0'),
                            fontSize = 12.sp,
                            color = ink.copy(.68f),
                        )
                        Text("  ${r.op}  ", color = accent, fontSize = 20.sp)
                        Box(Modifier.weight(1f)) { NumberText(r.raw, 18) }
                        Box(Modifier.weight(1f), contentAlignment = Alignment.CenterEnd) {
                            NumberText(
                                r.total.display(places),
                                18,
                                if (i == t.rows.lastIndex) accent else ink,
                            )
                        }
                    }
                }
            }
    }
}

@Composable
private fun Keypad(vm: FlowModel, t: Tape, voice: Boolean, h: Int) {
    val view = LocalView.current
    val feedback = remember(view) { KeyFeedback(view.context.applicationContext) }
    androidx.compose.runtime.DisposableEffect(feedback) { onDispose { feedback.close() } }
    val prefs by vm.prefs.collectAsStateWithLifecycle()
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Caption("New entry")
        Spacer(Modifier.width(12.dp))
        Box(Modifier.weight(1f), contentAlignment = Alignment.CenterEnd) {
            NumberText((if (t.rows.isEmpty()) "" else t.op + " ") + t.draft.ifEmpty { "0" }, 25)
        }
    }
    Row(Modifier.horizontalScroll(rememberScrollState())) {
        if (voice) Speech(vm)
        listOf("Undo", "Redo", "%", "MC", "MR", "M+", "M−").forEach { k ->
            TextButton(
                onClick = { feedback.play(false, prefs[hapticKey] != false, prefs[soundKey] == true); vm.press(k) },
                modifier = Modifier.widthIn(min = 48.dp),
                contentPadding = PaddingValues(6.dp),
            ) {
                Text(k)
            }
        }
        TextButton(onClick = { vm.switch(new = true) }) { Text("New") }
        if (t.memory.signum() != 0)
            Text("M ${t.memory}", Modifier.align(Alignment.CenterVertically))
    }
    keyRows.forEach { row ->
        Row(
            Modifier.fillMaxWidth().padding(bottom = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(7.dp),
        ) {
            row.forEachIndexed { i, k ->
                val op = i == 3
                val bg =
                    when {
                        k == "Add" -> accent
                        op -> accent.copy(.14f)
                        else -> MaterialTheme.colorScheme.surfaceVariant
                    }
                val interaction = remember { MutableInteractionSource() }
                val pressed by interaction.collectIsPressedAsState()
                val scale by
                    animateFloatAsState(
                        if (pressed) .93f else 1f,
                        spring(stiffness = 850f),
                        label = "Key",
                    )
                val selected = op && t.rows.isNotEmpty() && t.op == k
                val fill by
                    animateColorAsState(
                        if (selected) accent.copy(.29f) else bg,
                        tween(140),
                        label = "Operation",
                    )
                Surface(
                    interactionSource = interaction,
                    onClick = {
                        feedback.play(k == "Add", prefs[hapticKey] != false, prefs[soundKey] == true)
                        vm.press(k)
                    },
                    modifier =
                        Modifier.weight(1f)
                            .heightIn(min = h.dp)
                            .graphicsLayer {
                                scaleX = scale
                                scaleY = scale
                            }
                            .semantics {
                                contentDescription =
                                    when (k) {
                                        "⌫" -> "Backspace"
                                        "AC" -> "Clear all"
                                        else -> k
                                    }
                            },
                    shape = RoundedCornerShape(19.dp),
                    color = fill,
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Text(
                            k,
                            fontSize = if (k.length > 1) 20.sp else 25.sp,
                            fontWeight = FontWeight.Medium,
                            color =
                                when {
                                    k == "Add" -> MaterialTheme.colorScheme.onPrimary
                                    op -> accent
                                    k == "AC" -> MaterialTheme.colorScheme.error
                                    else -> ink
                                },
                        )
                    }
                }
            }
        }
    }
}

private val keyRows =
    listOf("AC ⌫ 00 ÷", "7 8 9 ×", "4 5 6 −", "1 2 3 +", "± 0 . Add").map { it.split(" ") }

@Composable
fun NumberDialog(title: String, initial: String, dismiss: () -> Unit, save: (String) -> Unit) {
    var value by rememberSaveable { mutableStateOf(initial) }
    val valid =
        runCatching { decimal(if (title.startsWith("Edit")) value.removeSuffix("%") else value) }
            .isSuccess
    AlertDialog(
        onDismissRequest = dismiss,
        title = { Text(title) },
        text = {
            OutlinedTextField(
                value,
                { value = it.take(1002) },
                singleLine = true,
                isError = !valid,
                label = { Text("Number") },
            )
        },
        confirmButton = { TextButton(enabled = valid, onClick = { save(value) }) { Text("Save") } },
        dismissButton = { TextButton(onClick = dismiss) { Text("Cancel") } },
    )
}

@Composable
private fun Speech(vm: FlowModel) {
    var text by rememberSaveable { mutableStateOf<String?>(null) }
    val recognize =
        rememberLauncherForActivityResult(StartActivityForResult()) { result ->
            text =
                result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
        }
    val permission =
        rememberLauncherForActivityResult(RequestPermission()) { yes ->
            if (yes)
                try {
                    recognize.launch(
                        Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                            .putExtra(
                                RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                                RecognizerIntent.LANGUAGE_MODEL_FREE_FORM,
                            )
                            .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
                    )
                } catch (_: ActivityNotFoundException) {
                    vm.report("Speech recognition unavailable")
                }
            else vm.report("Microphone permission denied")
        }
    TextButton(onClick = { permission.launch(android.Manifest.permission.RECORD_AUDIO) }) {
        Text("Voice")
    }
    text?.let { raw ->
        NumberDialog("Heard “$raw” · Review draft", raw, { text = null }) {
            vm.press("Voice", voice = it)
            text = null
        }
    }
}
