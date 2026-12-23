package com.lifeos

import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.util.AtomicFile
import androidx.core.content.FileProvider
import androidx.exifinterface.media.ExifInterface
import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.io.File
import java.io.InputStream
import java.util.UUID
import java.util.concurrent.Executors

private const val MODULE = "InvoiceFiles"
private const val REQUEST = 6182
private const val LIMIT = 15 * 1024 * 1024
private const val INVALID = "Choose a readable JPEG or an unlocked PDF of up to 10 pages."

class InvoicePackage : BaseReactPackage() {
    override fun getModule(name: String, reactContext: ReactApplicationContext) =
        if (name == MODULE) InvoiceFiles(reactContext) else null

    override fun getReactModuleInfoProvider() = ReactModuleInfoProvider {
        mapOf(MODULE to ReactModuleInfo(MODULE, InvoiceFiles::class.java.name, false, false, false, false))
    }
}

class InvoiceFiles(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = MODULE
    private val worker = Executors.newSingleThreadExecutor()
    private val root = File(context.noBackupFilesDir, "invoices")
    private val camera = File(context.cacheDir, "invoice-camera/photo.jpg")
    private var pending: Promise? = null
    private var capturing = false

    private fun run(promise: Promise, action: () -> Any?) {
        worker.execute {
            try { promise.resolve(action()) }
            catch (e: Exception) { promise.reject("invoice", e.message ?: INVALID, e) }
        }
    }

    private fun directory(id: String) = File(root, UUID.fromString(id).toString())

    @ReactMethod
    fun library(promise: Promise) = run(promise) {
        check(root.isDirectory || root.mkdirs()) { "Cannot open invoice storage." }
        val records = Arguments.createArray()
        root.listFiles()?.filter { it.isDirectory }?.forEach { folder ->
            val file = AtomicFile(File(folder, "record.json"))
            if (file.baseFile.exists()) records.pushString(file.readFully().decodeToString())
            else folder.deleteRecursively() // interrupted draft, never saved
        }
        camera.delete()
        Arguments.createMap().apply {
            putString("root", Uri.fromFile(root).toString() + "/")
            putArray("records", records)
        }
    }

    @ReactMethod
    fun save(id: String, json: String, promise: Promise) = run(promise) {
        val file = AtomicFile(File(directory(id), "record.json"))
        val stream = file.startWrite()
        try {
            stream.write(json.toByteArray())
            file.finishWrite(stream)
        } catch (e: Exception) {
            file.failWrite(stream)
            throw e
        }
        null
    }

    @ReactMethod
    fun remove(id: String, promise: Promise) = run(promise) {
        check(directory(id).deleteRecursively()) { "Unable to delete this invoice." }
        null
    }

    @ReactMethod
    fun importInvoice(source: String, sample: String, promise: Promise) {
        if (source == "sample") {
            run(promise) { sample.byteInputStream().use { process("Sample invoice.pdf", it) } }
            return
        }
        context.runOnUiQueueThread {
            val activity = context.currentActivity
            if (activity == null || pending != null) {
                promise.reject("busy", "Close the current picker and try again.")
                return@runOnUiQueueThread
            }
            pending = promise
            capturing = source == "camera"
            try {
                val intent = if (capturing) {
                    camera.parentFile?.mkdirs()
                    camera.delete()
                    val uri = FileProvider.getUriForFile(context, context.packageName + ".invoicecamera", camera)
                    Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                        putExtra(MediaStore.EXTRA_OUTPUT, uri)
                        addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                } else if (source == "photos") {
                    Intent(Intent.ACTION_GET_CONTENT).apply {
                        type = "image/jpeg"
                        addCategory(Intent.CATEGORY_OPENABLE)
                    }
                } else {
                    Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        type = "*/*"
                        addCategory(Intent.CATEGORY_OPENABLE)
                        putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/pdf", "image/jpeg"))
                    }
                }
                activity.startActivityForResult(intent, REQUEST)
            } catch (e: Exception) {
                pending = null
                promise.reject("picker", "This source is unavailable. Try another option.", e)
            }
        }
    }

    private val listener = object : BaseActivityEventListener() {
        override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
            if (requestCode != REQUEST) return
            val promise = pending ?: return
            pending = null
            val fromCamera = capturing
            if (resultCode != Activity.RESULT_OK) {
                if (fromCamera) camera.delete()
                promise.resolve(null)
                return
            }
            run(promise) {
                if (fromCamera) {
                    try { camera.inputStream().use { process("Camera invoice.jpg", it) } }
                    finally { camera.delete() }
                } else {
                    val uri = data?.data
                    require(uri != null && uri.scheme == "content") { INVALID }
                    val resolver = context.contentResolver
                    val name = resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
                        ?.use { if (it.moveToFirst()) it.getString(0) else null } ?: "Invoice"
                    resolver.openInputStream(uri)?.use { process(name, it) } ?: error(INVALID)
                }
            }
        }
    }

    init { context.addActivityEventListener(listener) }

    override fun invalidate() {
        context.removeActivityEventListener(listener)
        worker.shutdown()
        super.invalidate()
    }

    private fun process(name: String, input: InputStream): WritableMap {
        val dir = directory(UUID.randomUUID().toString())
        check(dir.mkdir()) { "Cannot create invoice storage." }
        try {
            val temp = File(dir, "import")
            temp.outputStream().use { output ->
                val buf = ByteArray(16384)
                var total = 0
                while (true) {
                    val n = input.read(buf)
                    if (n < 0) break
                    total += n
                    require(total <= LIMIT) { "This file exceeds 15 MB. Choose a smaller invoice." }
                    output.write(buf, 0, n)
                }
            }
            val prefix = ByteArray(5)
            temp.inputStream().use { require(it.read(prefix) == 5) { INVALID } }
            val ext = when {
                prefix.decodeToString() == "%PDF-" -> "pdf"
                prefix.take(3) == listOf<Byte>(-1, -40, -1) -> "jpg"
                else -> error(INVALID)
            }
            val original = File(dir, "original." + ext)
            check(temp.renameTo(original))
            val pages = Arguments.createArray()
            val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
            try {
                if (ext == "pdf") {
                    ParcelFileDescriptor.open(original, ParcelFileDescriptor.MODE_READ_ONLY).use { descriptor ->
                        PdfRenderer(descriptor).use { document ->
                            require(document.pageCount in 1..10) { INVALID }
                            val embedded = pdfText(context, original, document.pageCount)
                            for (index in 0 until document.pageCount) {
                                document.openPage(index).use { page ->
                                    val scale = 1900f / maxOf(page.width, page.height)
                                    val bitmap = Bitmap.createBitmap((page.width * scale).toInt(),
                                        (page.height * scale).toInt(), Bitmap.Config.ARGB_8888)
                                    bitmap.eraseColor(Color.WHITE)
                                    page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                                    pages.pushArray(scan(bitmap, recognizer, File(dir, "$index.jpg"), embedded.getOrNull(index)))
                                }
                            }
                        }
                    }
                } else {
                    pages.pushArray(scan(photo(original), recognizer, File(dir, "0.jpg")))
                }
            } catch (e: Exception) {
                throw IllegalArgumentException(INVALID, e)
            } finally { recognizer.close() }
            return Arguments.createMap().apply {
                putString("id", dir.name)
                putString("name", name)
                putString("ext", ext)
                putDouble("bytes", original.length().toDouble())
                putArray("pages", pages)
            }
        } catch (e: Exception) {
            dir.deleteRecursively()
            throw e
        }
    }

    private fun photo(file: File): Bitmap {
        val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(file.path, options)
        options.inJustDecodeBounds = false
        while (maxOf(options.outWidth, options.outHeight) / options.inSampleSize > 2600) {
            options.inSampleSize *= 2
        }
        val image = BitmapFactory.decodeFile(file.path, options) ?: error(INVALID)
        val exif = ExifInterface(file)
        val transform = Matrix().apply {
            if (exif.isFlipped) postScale(-1f, 1f)
            postRotate(exif.rotationDegrees.toFloat())
        }
        return Bitmap.createBitmap(image, 0, 0, image.width, image.height, transform, true)
            .also { if (it !== image) image.recycle() }
    }

    private fun scan(bitmap: Bitmap, recognizer: TextRecognizer, file: File, embedded: WritableArray? = null): WritableArray {
        val rows = Arguments.createArray()
        try {
            file.outputStream().use { check(bitmap.compress(Bitmap.CompressFormat.JPEG, 86, it)) }
            if (embedded != null) return embedded
            val input = InputImage.fromBitmap(bitmap, 0)
            val text = runCatching { Tasks.await(recognizer.process(input)) }.getOrNull()
            text?.textBlocks?.flatMap { it.lines }?.forEach { line ->
                val box = line.boundingBox ?: return@forEach
                rows.pushMap(Arguments.createMap().apply {
                    putString("text", line.text)
                    putInt("x", box.left)
                    putInt("y", box.centerY())
                    putInt("h", box.height())
                })
            }
        } finally { bitmap.recycle() }
        return rows
    }
}
