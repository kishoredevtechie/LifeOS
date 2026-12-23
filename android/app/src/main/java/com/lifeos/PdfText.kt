package com.lifeos

import android.content.Context
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableArray
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.text.PDFTextStripper
import com.tom_roush.pdfbox.text.TextPosition
import java.io.File
import kotlin.math.abs

// Keep the coordinates so digital PDFs and OCR use the same table parser.
private class PdfText(count: Int) : PDFTextStripper() {
    private val pages = List(count) { Arguments.createArray() }
    private val characters = IntArray(count)
    private val amounts = BooleanArray(count)
    private val money = Regex("""\d[\d,]*[.,]\d{2}\b|[₹$€£]\s*\d""")

    init { sortByPosition = true }

    override fun processTextPosition(position: TextPosition) {
        require(++characters[currentPageNo - 1] <= 20000)
        super.processTextPosition(position)
    }

    override fun writeString(text: String, positions: List<TextPosition>) {
        // PDFBox can join adjacent table cells with a single space, even
        // across a large gap. Preserve those columns for seller and totals.
        var from = 0
        for (i in 1 until positions.size) {
            val prev = positions[i - 1]
            val next = positions[i]
            val gap = next.xDirAdj - prev.xDirAdj - prev.widthDirAdj
            if (gap > prev.heightDir || abs(next.yDirAdj - prev.yDirAdj) > prev.heightDir * 0.6) {
                addCell(positions.subList(from, i))
                from = i
            }
        }
        if (from == 0) addCell(positions, text) else addCell(positions.subList(from, positions.size))
    }

    private fun addCell(positions: List<TextPosition>, label: String? = null) {
        val start = positions.firstOrNull() ?: return
        val text = (label ?: positions.joinToString("") { it.unicode }).trim()
        if (text.isEmpty()) return
        if (money.containsMatchIn(text)) amounts[currentPageNo - 1] = true
        pages[currentPageNo - 1].pushMap(Arguments.createMap().apply {
            putString("text", text)
            putDouble("x", start.xDirAdj.toDouble())
            putDouble("y", start.yDirAdj.toDouble())
            putDouble("h", start.heightDir.toDouble())
        })
    }

    fun read(pdf: PDDocument): List<WritableArray?> {
        getText(pdf)
        // A scanned invoice can have a selectable header or watermark.
        return pages.mapIndexed { i, page -> page.takeIf { amounts[i] && characters[i] >= 40 } }
    }
}

internal fun pdfText(context: Context, file: File, count: Int): List<WritableArray?> {
    return try {
        PDFBoxResourceLoader.init(context.applicationContext)
        PDDocument.load(file).use { pdf ->
            require(!pdf.isEncrypted && pdf.numberOfPages == count)
            PdfText(count).read(pdf)
        }
    } catch (_: Exception) {
        emptyList() // If embedded text cannot be read, recognize the rendered pages.
    }
}
