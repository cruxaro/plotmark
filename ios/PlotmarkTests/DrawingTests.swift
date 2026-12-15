import CoreGraphics
import Foundation
import ImageIO
import Testing

@testable import Plotmark

struct DrawingTests {
    private func render(_ count: Int, night: Bool) throws -> Data {
        let context = try #require(
            CGContext(
                data: nil, width: 800, height: 400, bitsPerComponent: 8,
                bytesPerRow: 3200, space: CGColorSpaceCreateDeviceRGB(),
                bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue))
        context.translateBy(x: 0, y: 400)
        context.scaleBy(x: 1, y: -1)
        let garden = Garden(contributions: count)
        GardenDrawing(context: context, night: night).draw(
            in: CGRect(x: 0, y: 0, width: 800, height: 400),
            plants: garden.plants(in: garden.bedCount))
        let image = try #require(context.makeImage())
        let bytes = NSMutableData()
        let target = try #require(CGImageDestinationCreateWithData(bytes, "public.png" as CFString, 1, nil))
        CGImageDestinationAddImage(target, image, nil)
        try #require(CGImageDestinationFinalize(target))
        return bytes as Data
    }

    @Test func everyGrowthStepChangesTheDrawing() throws {
        let images = try (0...19).map { try render($0, night: false) }
        for index in 1..<images.count {
            #expect(images[index] != images[index - 1])
        }
        let night = try render(18, night: true)
        #expect(night != images[18])
        #expect(try render(1, night: false) == images[1])
        #if os(macOS)
            if let path = ProcessInfo.processInfo.environment["PLOTMARK_ART_DIR"] {
                let folder = URL(fileURLWithPath: path)
                try images[1].write(to: folder.appendingPathComponent("sprout.png"))
                try night.write(to: folder.appendingPathComponent("full-bed.png"))
            }
        #endif
    }
}
