package dev.flowcalc

import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import org.junit.Rule
import org.junit.Test

@org.junit.runner.RunWith(org.robolectric.RobolectricTestRunner::class)
@org.robolectric.annotation.Config(sdk = [34], qualifiers = "w411dp-h891dp")
class LocalFlowTest {
    @get:Rule val rule = createAndroidComposeRule<MainActivity>()

    @Test
    fun continuousEntry() {
        rule.waitUntil(10000) { rule.onAllNodesWithText("AC").fetchSemanticsNodes().isNotEmpty() }
        fun tap(s: String) = rule.onNodeWithText(s).performClick()
        tap("AC")
        tap("8")
        tap("+")
        tap("3")
        tap("Add")
        rule.waitUntil(5000) { rule.onAllNodesWithText("11").fetchSemanticsNodes().size >= 2 }
        tap("Undo")
        rule.waitUntil(5000) { rule.onAllNodesWithText("11").fetchSemanticsNodes().isEmpty() }
        tap("Redo")
        rule.waitUntil(5000) { rule.onAllNodesWithText("11").fetchSemanticsNodes().size >= 2 }
    }

    @Test
    fun modes() {
        fun tap(s: String) {
            rule.onNodeWithText(s).performClick()
            rule.waitForIdle()
        }
        tap("Calculator  ▾")
        tap("Scientific")
        tap("2")
        tap("+")
        tap("3")
        tap("×")
        tap("4")
        tap("=")
        rule.onNodeWithText("14").assertExists()
        tap("Scientific  ▾")
        tap("Units")
        rule.onNodeWithText("0.001 km").assertExists()
        tap("Swap")
        rule.onNodeWithText("1,000 m").assertExists()
        tap("Units  ▾")
        tap("Settings")
        tap("System  ▾")
        tap("AMOLED")
        rule.waitUntil(5000) {
            rule.onAllNodesWithText("AMOLED  ▾").fetchSemanticsNodes().isNotEmpty()
        }
        tap("Settings  ▾")
        tap("History")
        rule.onNodeWithText("Clear history").assertExists()
    }
}
