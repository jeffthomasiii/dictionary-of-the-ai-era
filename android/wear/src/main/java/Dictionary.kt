package org.justathoughtblog.epochlex.wear

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import org.json.JSONObject

private fun normalize(text: String) = text.lowercase().trim()
    .replace(Regex("[^\\p{L}\\p{N}]+"), " ").trim()

data class Entry(val slug: String, val term: String, val definition: String,
                 val aliases: List<String>, val added: LocalDate, val speak: String) {
    val keys = (listOf(term) + aliases).map(::normalize)
    val group = term.first().let { if (it.isDigit()) "0–9" else it.uppercase() }
}

class Dictionary(data: JSONObject) {
    val zone: ZoneId = ZoneId.of(data.getString("zone"))
    private val start = LocalDate.parse(data.getString("start"))
    private val version = data.getString("version")
    private val window = data.getInt("window")
    private val records = data.getJSONArray("records").let { array ->
        List(array.length()) { i ->
            val row = array.getJSONObject(i)
            val aliases = row.getJSONArray("aliases")
            Entry(row.getString("slug"), row.getString("term"), row.getString("definition"),
                List(aliases.length()) { aliases.getString(it) },
                LocalDate.parse(row.getString("added")), row.getString("speak"))
        }
    }
    val bySlug = records.associateBy { it.slug }
    val groups = records.sortedBy { it.term.lowercase() }.groupBy { it.group }.toSortedMap()

    fun search(query: String): List<Entry> {
        val key = normalize(query)
        if (key.isBlank()) return emptyList()
        val hits = records.mapNotNull { entry ->
            val rank = entry.keys.minOf {
                when {
                    it == key -> 0
                    it.startsWith(key) -> 1
                    key in it -> 2
                    else -> 3
                }
            }
            if (rank < 3) rank to entry else null
        }.sortedWith(compareBy({ it.first }, { it.second.term.lowercase() }))
        if (hits.count { it.first == 0 } == 1) return listOf(hits.first().second)
        return hits.map { it.second }
    }

    // Replay once per process. Keep the site's order and unsigned 32-bit hash.
    private val schedule = mutableMapOf<LocalDate, Entry>()
    private val recent = mutableListOf<String>()
    private var next = start

    @Synchronized fun daily(date: LocalDate): Entry? {
        while (next <= date) {
            val eligible = records.filter { it.added < next }
            if (eligible.isNotEmpty()) {
                val history = recent.toMutableList()
                var excluded = history.toSet()
                while (eligible.all { it.slug in excluded }) {
                    history.removeAt(0)
                    excluded = history.toSet()
                }
                val choices = eligible.filterNot { it.slug in excluded }
                val hash = "$version|$next".fold(0x811c9dc5u) { h, ch ->
                    (h xor ch.code.toUInt()) * 0x01000193u
                }
                val entry = choices[(hash % choices.size.toUInt()).toInt()]
                schedule[next] = entry
                recent.add(entry.slug)
                if (recent.size > window) recent.removeAt(0)
            }
            next = next.plusDays(1)
        }
        return schedule[date]
    }

    fun today(now: Instant = Instant.now()) = daily(now.atZone(zone).toLocalDate())
}
