package dev.flowcalc

import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import org.junit.Rule
import org.junit.Test

class FlowTest {
    @get:Rule val rule = createAndroidComposeRule<MainActivity>()

    @Test
    fun continuousEntry() {
        rule.waitUntil(10000) { rule.onAllNodesWithText("AC").fetchSemanticsNodes().isNotEmpty() }
        fun tap(s: String) =
            rule
                .onNodeWithText(s)
                .performSemanticsAction(androidx.compose.ui.semantics.SemanticsActions.OnClick)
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
}
