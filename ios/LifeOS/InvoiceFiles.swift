import React
import UIKit
import PhotosUI
import UniformTypeIdentifiers
import PDFKit
import Vision
import AVFoundation

private let sizeLimit = 15 * 1024 * 1024
private let invalidFile = "Choose a readable JPEG or an unlocked PDF of up to 10 pages."
private let tooLarge = "This file exceeds 15 MB. Choose a smaller invoice."

private struct InvoiceError: LocalizedError {
  let errorDescription: String?
  init(_ message: String) { errorDescription = message }
}

@objc(InvoiceFiles)
final class InvoiceFiles: NSObject, UIDocumentPickerDelegate, PHPickerViewControllerDelegate,
                          UIImagePickerControllerDelegate, UINavigationControllerDelegate {
  @objc static func requiresMainQueueSetup() -> Bool { false }

  private let queue = DispatchQueue(label: "lifeos.invoices", qos: .userInitiated)
  private let files = FileManager.default
  private var pending: (RCTPromiseResolveBlock, RCTPromiseRejectBlock)?
  private typealias Block = [String: Any]

  private func root() throws -> URL {
    var url = try files.url(for: .applicationSupportDirectory, in: .userDomainMask,
                            appropriateFor: nil, create: true).appendingPathComponent("Invoices", isDirectory: true)
    try files.createDirectory(at: url, withIntermediateDirectories: true)
    var options = URLResourceValues()
    options.isExcludedFromBackup = true
    try url.setResourceValues(options)
    return url
  }

  private func directory(_ id: String) throws -> URL {
    guard UUID(uuidString: id) != nil else { throw InvoiceError("Invalid invoice ID.") }
    return try root().appendingPathComponent(id, isDirectory: true)
  }

  private func run(_ resolve: @escaping RCTPromiseResolveBlock, _ reject: @escaping RCTPromiseRejectBlock,
                   _ action: @escaping () throws -> Any?) {
    queue.async {
      do { resolve(try action()) }
      catch { reject("invoice", error.localizedDescription, error) }
    }
  }

  @objc func library(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
    run(resolve, reject) { [self] in
      let base = try root()
      var records = [String]()
      for dir in try files.contentsOfDirectory(at: base, includingPropertiesForKeys: nil)
        where UUID(uuidString: dir.lastPathComponent) != nil {
        let record = dir.appendingPathComponent("record.json")
        if files.fileExists(atPath: record.path) {
          records.append(try String(contentsOf: record, encoding: .utf8))
        } else {
          // An import interrupted before confirmation.
          try? files.removeItem(at: dir)
        }
      }
      return ["root": base.absoluteString, "records": records] as Block
    }
  }

  @objc func save(_ id: String, json: String, resolve: @escaping RCTPromiseResolveBlock,
                  reject: @escaping RCTPromiseRejectBlock) {
    run(resolve, reject) { [self] in
      try Data(json.utf8).write(to: directory(id).appendingPathComponent("record.json"),
                               options: [.atomic, .completeFileProtection])
      return nil
    }
  }

  @objc func remove(_ id: String, resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
    run(resolve, reject) { [self] in
      try files.removeItem(at: directory(id))
      return nil
    }
  }

  @objc func importInvoice(_ source: String, sample: String, resolve: @escaping RCTPromiseResolveBlock,
                           reject: @escaping RCTPromiseRejectBlock) {
    DispatchQueue.main.async { [self] in
      guard pending == nil, let presenter = RCTPresentedViewController() else {
        reject("busy", "Close the current picker and try again.", nil)
        return
      }
      pending = (resolve, reject)
      switch source {
      case "sample": finish { ("Sample invoice.pdf", Data(sample.utf8)) }
      case "camera":
        guard UIImagePickerController.isSourceTypeAvailable(.camera) else {
          finish { throw InvoiceError("Camera unavailable. Choose a photo or file instead.") }
          return
        }
        AVCaptureDevice.requestAccess(for: .video) { allowed in
          DispatchQueue.main.async {
            guard allowed else {
              self.finish { throw InvoiceError("Allow camera access in Settings to photograph an invoice.") }
              return
            }
            let picker = UIImagePickerController()
            picker.sourceType = .camera
            picker.delegate = self
            presenter.present(picker, animated: true)
          }
        }
      case "photos":
        var config = PHPickerConfiguration()
        config.filter = .images
        config.selectionLimit = 1
        let picker = PHPickerViewController(configuration: config)
        picker.delegate = self
        presenter.present(picker, animated: true)
      default:
        let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.jpeg, .pdf], asCopy: false)
        picker.delegate = self
        presenter.present(picker, animated: true)
      }
    }
  }

  private func cancel() {
    pending?.0(nil)
    pending = nil
  }

  private func finish(_ read: @escaping () throws -> (String, Data)) {
    guard let (resolve, reject) = pending else { return }
    pending = nil
    run(resolve, reject) { [self] in
      let (name, data) = try read()
      return try process(name, data)
    }
  }

  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { cancel() }

  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
    guard let url = urls.first else { cancel(); return }
    finish {
      let scoped = url.startAccessingSecurityScopedResource()
      defer { if scoped { url.stopAccessingSecurityScopedResource() } }
      var result: Result<Data, Error>?
      var coordinationError: NSError?
      NSFileCoordinator().coordinate(readingItemAt: url, options: [], error: &coordinationError) { local in
        result = Result {
          let handle = try FileHandle(forReadingFrom: local)
          defer { try? handle.close() }
          var data = Data()
          while let chunk = try handle.read(upToCount: 65536), !chunk.isEmpty {
            guard data.count + chunk.count <= sizeLimit else { throw InvoiceError(tooLarge) }
            data.append(chunk)
          }
          return data
        }
      }
      if let coordinationError { throw coordinationError }
      guard let result else { throw InvoiceError(invalidFile) }
      return (url.lastPathComponent, try result.get())
    }
  }

  func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
    picker.dismiss(animated: true)
    cancel()
  }

  func imagePickerController(_ picker: UIImagePickerController,
                             didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
    picker.dismiss(animated: true)
    let image = info[.originalImage] as? UIImage
    finish {
      guard let jpeg = image?.jpegData(compressionQuality: 0.9) else { throw InvoiceError(invalidFile) }
      return ("Camera invoice.jpg", jpeg)
    }
  }

  func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
    picker.dismiss(animated: true)
    guard let provider = results.first?.itemProvider else { cancel(); return }
    provider.loadDataRepresentation(forTypeIdentifier: UTType.image.identifier) { data, _ in
      DispatchQueue.main.async {
        self.finish {
          guard let data else { throw InvoiceError(invalidFile) }
          if data.count > sizeLimit { throw InvoiceError(tooLarge) }
          if data.starts(with: [0xff, 0xd8, 0xff]) { return ("Photo.jpg", data) }
          guard let jpeg = self.thumbnail(data)?.jpegData(compressionQuality: 0.95) else {
            throw InvoiceError(invalidFile)
          }
          return ("Photo.jpg", jpeg)
        }
      }
    }
  }

  private func thumbnail(_ data: Data) -> UIImage? {
    guard let src = CGImageSourceCreateWithData(data as CFData, nil) else { return nil }
    let options: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true,
                                    kCGImageSourceCreateThumbnailWithTransform: true,
                                    kCGImageSourceThumbnailMaxPixelSize: 2200]
    return CGImageSourceCreateThumbnailAtIndex(src, 0, options as CFDictionary).map { UIImage(cgImage: $0) }
  }

  private func process(_ name: String, _ data: Data) throws -> Block {
    guard data.count <= sizeLimit else { throw InvoiceError(tooLarge) }
    let pdf = data.starts(with: Data("%PDF-".utf8))
    let document = pdf ? PDFDocument(data: data) : nil
    if pdf {
      guard let document, !document.isLocked, (1...10).contains(document.pageCount) else {
        throw InvoiceError(invalidFile)
      }
    } else if !data.starts(with: [0xff, 0xd8, 0xff]) { throw InvoiceError(invalidFile) }
    let id = UUID().uuidString
    let dir = try directory(id)
    try files.createDirectory(at: dir, withIntermediateDirectories: false,
                              attributes: [.protectionKey: FileProtectionType.complete])
    let ext = pdf ? "pdf" : "jpg"
    do {
      try data.write(to: dir.appendingPathComponent("original." + ext), options: .completeFileProtection)
      var pages = [[Block]]()
      for i in 0..<(document?.pageCount ?? 1) {
        try autoreleasepool {
          let image: UIImage
          let page = document?.page(at: i)
          if let page {
            let box = page.bounds(for: .cropBox)
            guard box.width > 0, box.height > 0 else { throw InvoiceError(invalidFile) }
            let scale = 1900 / max(box.width, box.height)
            image = page.thumbnail(of: CGSize(width: box.width * scale, height: box.height * scale), for: .cropBox)
          } else if !pdf, let photo = thumbnail(data) { image = photo }
          else { throw InvoiceError(invalidFile) }
          guard let preview = image.jpegData(compressionQuality: 0.86) else { throw InvoiceError(invalidFile) }
          try preview.write(to: dir.appendingPathComponent("\(i).jpg"), options: .completeFileProtection)
          let words = page.flatMap(embeddedText) ?? recognize(image)
          if words.isEmpty, let text = page?.string {
            pages.append(text.split(separator: "\n").enumerated().map {
              ["text": String($0.element), "x": 0, "y": $0.offset * 2, "h": 1]
            })
          } else { pages.append(words) }
        }
      }
      return ["id": id, "name": name, "ext": ext, "bytes": data.count, "pages": pages]
    } catch {
      try? files.removeItem(at: dir)
      throw error
    }
  }

  // Read the original digits and cell positions when the PDF contains a
  // usable text layer. A scanned page may have only a selectable header.
  private func embeddedText(_ page: PDFPage) -> [Block]? {
    let count = page.numberOfCharacters
    guard (40...20000).contains(count),
          let selection = page.selection(for: NSRange(location: 0, length: count)),
          let text = selection.string,
          text.range(of: #"\d[\d,]*[.,]\d{2}\b|[₹$€£]\s*\d"#, options: .regularExpression) != nil else {
      return nil
    }
    let box = page.bounds(for: .cropBox)
    let cells: [Block] = selection.selectionsByLine().compactMap { line in
      guard let value = line.string?.trimmingCharacters(in: .whitespacesAndNewlines),
            !value.isEmpty else { return nil }
      let bounds = line.bounds(for: page)
      return ["text": value, "x": bounds.minX, "y": box.maxY - bounds.midY, "h": bounds.height]
    }
    return cells.isEmpty ? nil : cells
  }

  private func recognize(_ image: UIImage) -> [Block] {
    guard let cgImage = image.cgImage else { return [] }
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = false
    try? VNImageRequestHandler(cgImage: cgImage, options: [:]).perform([request])
    return (request.results ?? []).compactMap { observation in
      guard let text = observation.topCandidates(1).first?.string else { return nil }
      let box = observation.boundingBox
      return ["text": text, "x": box.minX, "y": 1 - box.midY, "h": box.height]
    }
  }
}
