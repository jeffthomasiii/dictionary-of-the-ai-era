package org.justathoughtblog.epochlex.wear

import java.io.File
import java.time.Instant
import java.time.LocalDate
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class DictionaryTest {
    private val book = Dictionary(JSONObject(File("build/generated/watchAssets/dictionary.json").readText()))

    @Test fun parity() {
        val expected = JSONObject(File("build/daily-test.json").readText())
        assertTrue(expected.length() > 90)
        for (date in expected.keys()) {
            assertEquals(date, expected.getString(date), book.daily(LocalDate.parse(date))?.slug)
        }
        assertNull(book.daily(LocalDate.parse("2026-09-14")))
        for ((instant, day) in listOf("2026-12-22T07:59:59Z" to "2026-12-21",
            "2026-12-22T08:00:00Z" to "2026-12-22", "2027-03-15T07:00:00Z" to "2027-03-15")) {
            assertEquals(expected.getString(day), book.today(Instant.parse(instant))?.slug)
        }
    }

    @Test fun lookup() {
        assertEquals("token", book.search(" TOKEN ").single().slug)
        assertEquals("retrieval-recall", book.search("Recall@k").single().slug)
        assertEquals("ay jenn tick", book.search("Agentic").single().speak)
        assertTrue(book.search("agent").size > 1)
        assertTrue(book.search("RLVR").single().term.contains("Verifiable Rewards"))
        assertTrue(book.search("zz-no-such-word").isEmpty())
        assertTrue(book.search("...").isEmpty())
        assertTrue(book.groups.containsKey("0–9"))
    }
}
