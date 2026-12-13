import CoreImage
import ExpoModulesCore
import UIKit
import Vision

// Kıyafet fotoğrafının arka planını cihazda temizler.
// Apple Vision'ın "subject lifting" teknolojisini (iOS 17+) kullanır: fotoğraftaki ana
// nesne ayrılır, sınırlarına göre kırpılır, küçültülür ve şeffaf PNG olarak kaydedilir.
// Orijinal fotoğraf cihazdan hiç çıkmaz; yalnızca bu kesilmiş görsel yüklenir.

struct CutoutResult: Record {
  @Field var uri: String = ""
  @Field var width: Int = 0
  @Field var height: Int = 0
  /// Baskın renkler, en çok yer kaplayandan başlayarak (#RRGGBB).
  @Field var colors: [String] = []
  /// Her rengin kıyafet içindeki payı (0–1), colors ile aynı sırada.
  @Field var colorShares: [Double] = []
}

final class InvalidImageException: Exception {
  override var reason: String { "Fotoğraf açılamadı." }
}

final class NoSubjectException: Exception {
  override var reason: String { "Fotoğrafta ayrılabilecek bir kıyafet bulunamadı." }
}

final class SaveFailedException: Exception {
  override var reason: String { "Kesilmiş görsel kaydedilemedi." }
}

public class SubjectCutoutModule: Module {
  private let ciContext = CIContext(options: [.cacheIntermediates: false])

  public func definition() -> ModuleDefinition {
    Name("SubjectCutout")

    // AsyncFunction arka plan kuyruğunda çalışır; arayüz donmaz.
    AsyncFunction("cutoutAsync") { (uri: String, maxSize: Int) -> CutoutResult in
      try self.cutout(uri: uri, maxSize: maxSize)
    }
  }

  private func cutout(uri: String, maxSize: Int) throws -> CutoutResult {
    guard let url = URL(string: uri),
      let input = CIImage(contentsOf: url, options: [.applyOrientationProperty: true])
    else {
      throw InvalidImageException()
    }

    // 1. Ana nesneyi bul ve arka planı şeffaf, nesneye göre kırpılmış görseli üret.
    let request = VNGenerateForegroundInstanceMaskRequest()
    let handler = VNImageRequestHandler(ciImage: input)
    try handler.perform([request])

    guard let observation = request.results?.first, !observation.allInstances.isEmpty else {
      throw NoSubjectException()
    }

    let masked = try observation.generateMaskedImage(
      ofInstances: observation.allInstances,
      from: handler,
      croppedToInstancesExtent: true
    )

    // 2. En uzun kenarı maxSize olacak şekilde küçült.
    var image = CIImage(cvPixelBuffer: masked)
    let longest = max(image.extent.width, image.extent.height)
    if longest > CGFloat(maxSize) {
      let scale = CGFloat(maxSize) / longest
      image = image.transformed(by: CGAffineTransform(scaleX: scale, y: scale))
    }

    guard let colorSpace = CGColorSpace(name: CGColorSpace.sRGB),
      let cgImage = ciContext.createCGImage(
        image, from: image.extent.integral, format: .RGBA8, colorSpace: colorSpace)
    else {
      throw SaveFailedException()
    }

    // 3. Şeffaf PNG olarak geçici klasöre kaydet.
    guard let png = UIImage(cgImage: cgImage).pngData() else {
      throw SaveFailedException()
    }
    let folder = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("cutouts", isDirectory: true)
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    let file = folder.appendingPathComponent("\(UUID().uuidString).png")
    try png.write(to: file)

    // 4. Baskın renkleri çıkar.
    let palette = dominantColors(of: cgImage, colorSpace: colorSpace)

    var result = CutoutResult()
    result.uri = file.absoluteString
    result.width = cgImage.width
    result.height = cgImage.height
    result.colors = palette.map { $0.hex }
    result.colorShares = palette.map { $0.share }
    return result
  }

  // Görseli 64×64'e indirip yalnızca opak (kıyafete ait) pikselleri alır ve k-means ile
  // en fazla 3 renk kümesi bulur. Şeffaf arka plan hesaba katılmaz.
  private func dominantColors(of image: CGImage, colorSpace: CGColorSpace) -> [(hex: String, share: Double)] {
    let side = 64
    var bytes = [UInt8](repeating: 0, count: side * side * 4)
    let drawn: Bool = bytes.withUnsafeMutableBytes { buffer in
      guard
        let context = CGContext(
          data: buffer.baseAddress, width: side, height: side, bitsPerComponent: 8,
          bytesPerRow: side * 4, space: colorSpace,
          bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
      else { return false }
      context.interpolationQuality = .medium
      context.draw(image, in: CGRect(x: 0, y: 0, width: side, height: side))
      return true
    }
    guard drawn else { return [] }

    var points: [SIMD3<Double>] = []
    points.reserveCapacity(side * side)
    for i in stride(from: 0, to: bytes.count, by: 4) {
      let alpha = Double(bytes[i + 3])
      if alpha < 230 { continue }
      points.append(
        SIMD3(Double(bytes[i]) * 255 / alpha, Double(bytes[i + 1]) * 255 / alpha, Double(bytes[i + 2]) * 255 / alpha))
    }
    guard points.count >= 20 else { return [] }

    // Başlangıç merkezleri: parlaklığa göre sıralanmış piksellerin 1/6, 3/6, 5/6 noktaları.
    // Rastgelelik yok; aynı görsel her seferinde aynı sonucu verir.
    let sorted = points.sorted { luminance($0) < luminance($1) }
    let k = 3
    var centers = (0..<k).map { sorted[(sorted.count * (2 * $0 + 1)) / (2 * k)] }
    var assignment = [Int](repeating: 0, count: points.count)

    for _ in 0..<12 {
      for (index, point) in points.enumerated() {
        var best = 0
        var bestDistance = Double.greatestFiniteMagnitude
        for (c, center) in centers.enumerated() {
          let d = point - center
          let distance = (d * d).sum()
          if distance < bestDistance {
            bestDistance = distance
            best = c
          }
        }
        assignment[index] = best
      }
      var sums = [SIMD3<Double>](repeating: .zero, count: k)
      var counts = [Int](repeating: 0, count: k)
      for (index, point) in points.enumerated() {
        sums[assignment[index]] += point
        counts[assignment[index]] += 1
      }
      for c in 0..<k where counts[c] > 0 {
        centers[c] = sums[c] / Double(counts[c])
      }
    }

    var counts = [Int](repeating: 0, count: k)
    for c in assignment { counts[c] += 1 }
    let total = Double(points.count)

    return (0..<k)
      .filter { counts[$0] > 0 }
      .sorted { counts[$0] > counts[$1] }
      .map { (hex: hexString(centers[$0]), share: Double(counts[$0]) / total) }
  }

  private func luminance(_ color: SIMD3<Double>) -> Double {
    0.2126 * color.x + 0.7152 * color.y + 0.0722 * color.z
  }

  private func hexString(_ color: SIMD3<Double>) -> String {
    let clamp = { (value: Double) -> Int in Int(min(255, max(0, value.rounded()))) }
    return String(format: "#%02X%02X%02X", clamp(color.x), clamp(color.y), clamp(color.z))
  }
}
