package org.justathoughtblog.epochlex.wear

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.speech.RecognizerIntent
import android.speech.tts.TextToSpeech
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts.StartActivityForResult
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.*
import androidx.compose.ui.focus.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.rotary.onRotaryScrollEvent
import androidx.compose.ui.platform.*
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.*
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.*
import androidx.wear.compose.material.*
import androidx.wear.compose.navigation.*
import androidx.compose.foundation.gestures.scrollBy
import kotlinx.coroutines.*
import org.json.JSONObject
import java.util.Locale

object Books {
    @Volatile private var cached: Dictionary? = null
    fun load(context: Context): Dictionary = cached ?: synchronized(this) {
        cached ?: Dictionary(JSONObject(context.assets.open("dictionary.json")
            .bufferedReader().use { it.readText() })).also { cached = it }
    }
}

class WatchActivity : ComponentActivity() {
    private var voice: TextToSpeech? = null
    private var ready = false
    private fun pronounce(entry: Entry) {
        if (!ready || voice?.speak(entry.speak, TextToSpeech.QUEUE_FLUSH, null, entry.slug)
            != TextToSpeech.SUCCESS) {
            Toast.makeText(this, "Pronunciation unavailable", Toast.LENGTH_SHORT).show()
        }
    }
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        voice = TextToSpeech(this) { status ->
            runOnUiThread {
                ready = status == TextToSpeech.SUCCESS &&
                    (voice?.setLanguage(Locale.US) ?: -1) >= 0
            }
        }
        val fromTile = intent.getStringExtra("entry")
        setContent {
            val book by produceState<Dictionary?>(null) {
                value = withContext(Dispatchers.IO) { Books.load(applicationContext) }
            }
            MaterialTheme {
                Box(Modifier.fillMaxSize().background(Color.Black), contentAlignment = Alignment.Center) {
                    book?.let { Reader(it, fromTile, ::pronounce) } ?: CircularProgressIndicator()
                }
            }
        }
    }
    override fun onStop() { voice?.stop(); super.onStop() }
    override fun onDestroy() { voice?.shutdown(); voice = null; super.onDestroy() }
}

private val sage = Color(0xFFB7D6AF)
private val blue = Color(0xFF98CED2)
private val charcoal = Color(0xFF2B333B)
private val editorial = FontFamily(Font(R.font.playfair_bold, FontWeight.Bold))
private val bodyTypeface = FontFamily(Font(R.font.inter_regular))

@Composable private fun Label(value: String, size: Int = 15, color: Color = Color.White,
                              heading: Boolean = false) {
    Text(value, color = color, textAlign = TextAlign.Center, fontSize = size.sp,
        fontWeight = if (heading) FontWeight.Bold else FontWeight.Normal,
        fontFamily = if (heading) editorial else bodyTypeface)
}

@Composable private fun Pill(title: String, icon: Int? = null, primary: Boolean = false,
                             click: () -> Unit) {
    val ink = if (primary) Color(0xFF0F1D2D) else Color.White
    Row(Modifier.fillMaxWidth().heightIn(min = 48.dp)
        .background(if (primary) sage else charcoal, CircleShape).clickable(onClick = click)
        .padding(horizontal = 12.dp, vertical = 6.dp),
        horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
        if (icon != null) {
            Icon(painterResource(icon), null, tint = ink, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(6.dp))
        }
        Label(title, 15, ink)
    }
}

@Composable private fun Page(input: Boolean = false, content: LazyListScope.() -> Unit) {
    val state = rememberLazyListState()
    val focus = remember { FocusRequester() }
    val scope = rememberCoroutineScope()
    val h = LocalConfiguration.current.screenHeightDp.dp
    Box(Modifier.fillMaxSize()) {
        LazyColumn(Modifier.fillMaxSize().onRotaryScrollEvent {
            scope.launch { state.scrollBy(it.verticalScrollPixels) }
            true
        }.focusRequester(focus).focusable(), state = state,
            contentPadding = PaddingValues(horizontal = 22.dp, vertical = h * 0.16f),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(5.dp, Alignment.CenterVertically),
            content = content)
        if (state.canScrollForward || state.canScrollBackward) PositionIndicator(lazyListState = state)
        if (!state.canScrollBackward && !input) TimeText()
    }
    LaunchedEffect(input) { if (!input) focus.requestFocus() }
}

@Composable private fun Reader(book: Dictionary, fromTile: String?, speak: (Entry) -> Unit) {
    val context = LocalContext.current
    val prefs = remember { context.getSharedPreferences("watch", Context.MODE_PRIVATE) }
    var saved by remember { mutableStateOf(prefs.getString("saved", "").orEmpty()
        .split(',').filter { it.isNotEmpty() }) }
    fun save(list: List<String>) {
        saved = list
        prefs.edit().putString("saved", list.joinToString(",")).apply()
    }
    val today by produceState<Entry?>(null) {
        while (true) {
            value = withContext(Dispatchers.Default) { book.today() }
            delay(15000)
        }
    }
    var query by rememberSaveable { mutableStateOf("") }
    var status by rememberSaveable { mutableStateOf("") }
    val nav = rememberSwipeDismissableNavController()
    fun open(entry: Entry) = nav.navigate("entry/" + entry.slug)
    fun lookup(text: String) {
        query = text.trim()
        val hits = book.search(query)
        if (hits.size == 1) open(hits.first()) else nav.navigate("results")
    }
    val voice = rememberLauncherForActivityResult(StartActivityForResult()) { response ->
        if (response.resultCode == Activity.RESULT_OK) {
            val text = response.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
            if (text.isNullOrBlank()) status = "No speech detected" else lookup(text)
        } else status = "Try again or type"
    }
    fun dictate() {
        status = ""
        try {
            voice.launch(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-US"))
        } catch (_: ActivityNotFoundException) { status = "Voice unavailable" }
          catch (_: SecurityException) { status = "Voice unavailable" }
    }
    fun LazyListScope.entries(list: List<Entry>) {
        items(list, key = { it.slug }) { entry -> Pill(entry.term) { open(entry) } }
    }
    var tileHandled by rememberSaveable { mutableStateOf(false) }
    SwipeDismissableNavHost(navController = nav, startDestination = "home") {
        composable("home") {
            LaunchedEffect(Unit) {
                if (!tileHandled) {
                    tileHandled = true
                    fromTile?.let { book.bySlug[it] }?.let { open(it) }
                }
            }
            Page {
                item {
                    Column(Modifier.fillMaxWidth().heightIn(min = 48.dp)
                        .clickable { today?.let { open(it) } },
                        horizontalAlignment = Alignment.CenterHorizontally) {
                        Label("TODAY", 12, blue)
                        Label(today?.term ?: "EpochLex", 18, heading = true)
                    }
                }
                item { Pill("Search", R.drawable.search, true) { status = ""; nav.navigate("search") } }
                item { Pill("Saved", R.drawable.bookmark) { nav.navigate("saved") } }
            }
        }
        composable("search") {
            Page {
                item { Label("Search", 20, heading = true) }
                if (status.isNotEmpty()) item { Label(status, 13, blue) }
                item { Pill("Speak", R.drawable.mic, true) { dictate() } }
                item { Pill("Type", R.drawable.keyboard) { nav.navigate("type") } }
                item { Pill("Browse A–Z") { nav.navigate("letters") } }
                item { Pill("About EpochLex") { nav.navigate("about") } }
            }
        }
        composable("type") {
            var input by rememberSaveable { mutableStateOf(query) }
            Page(input = true) {
                item { Label("Type a term", 17, heading = true) }
                item {
                    BasicTextField(input, { input = it }, Modifier.fillMaxWidth()
                        .background(charcoal, CircleShape).padding(14.dp),
                        textStyle = TextStyle(color = Color.White, fontSize = 16.sp, fontFamily = bodyTypeface),
                        cursorBrush = SolidColor(blue), singleLine = true,
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                        keyboardActions = KeyboardActions(onSearch = { if (input.isNotBlank()) lookup(input) }))
                }
                item { Pill("Search", primary = true) { if (input.isNotBlank()) lookup(input) } }
            }
        }
        composable("results") {
            val hits = remember(query) { book.search(query) }
            Page {
                item { Label(query, 18, heading = true) }
                if (hits.isEmpty()) {
                    item { Label("No match", 15, blue) }
                    item { Pill("Try again") { nav.popBackStack("search", false) } }
                    item { Pill("Type") { nav.popBackStack("search", false); nav.navigate("type") } }
                } else entries(hits)
            }
        }
        composable("letters") {
            Page { items(book.groups.keys.toList()) { letter ->
                Pill(letter) { nav.navigate("group/$letter") }
            } }
        }
        composable("group/{letter}") { back ->
            val letter = back.arguments?.getString("letter").orEmpty()
            Page { entries(book.groups[letter].orEmpty()) }
        }
        composable("saved") {
            val list = saved.mapNotNull { book.bySlug[it] }
            Page {
                item { Label("Saved", 21, heading = true) }
                if (list.isEmpty()) {
                    item { Label("Tap the bookmark on a term to save it here.") }
                    item { Pill("Search", primary = true) { nav.navigate("search") } }
                } else entries(list)
            }
        }
        composable("entry/{slug}") { back ->
            val entry = book.bySlug[back.arguments?.getString("slug")] ?: return@composable
            val marked = entry.slug in saved
            val haptic = LocalHapticFeedback.current
            Page {
                item { Label(entry.term, if (entry.term.length > 16) 18 else 24, heading = true) }
                val split = entry.definition.indexOf(". ").takeIf { it in 1..90 }?.plus(1) ?: 0
                if (split > 0) item { Label(entry.definition.take(split)) }
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(onClick = { speak(entry) }, colors = ButtonDefaults.buttonColors(backgroundColor = charcoal)) {
                            Icon(painterResource(R.drawable.speaker), "Pronounce", tint = blue)
                        }
                        Button(onClick = {
                            save(if (marked) saved - entry.slug else listOf(entry.slug) + saved)
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                        }, colors = ButtonDefaults.buttonColors(backgroundColor = charcoal)) {
                            Icon(painterResource(if (marked) R.drawable.saved else R.drawable.bookmark),
                                if (marked) "Remove from Saved" else "Save",
                                tint = if (marked) sage else Color.White)
                        }
                    }
                }
                item { Label(entry.definition.drop(split).trim()) }
            }
        }
        composable("about") {
            Page {
                item { Label("EpochLex", 20, heading = true) }
                item { Label("Dictionary of the AI Era by Jeff Thomas III", 14) }
                item { Label("epochlex.justathoughtblog.org", 12, blue) }
                item { Label("Dictionary content • CC BY 4.0", 13) }
                item { Label("https://creativecommons.org/licenses/by/4.0/", 12) }
            }
        }
    }
}
