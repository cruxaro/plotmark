import CoreGraphics
import Foundation

/// A 400 × 200 point landscape, drawn in a top-left-origin context.
struct GardenDrawing {
    let context: CGContext
    let night: Bool

    func draw(in bounds: CGRect, plants: [Garden.Plant]) {
        context.saveGState()
        defer { context.restoreGState() }
        context.translateBy(x: bounds.minX, y: bounds.minY)
        context.scaleBy(x: bounds.width / 400, y: bounds.height / 200)
        context.clip(to: CGRect(x: 0, y: 0, width: 400, height: 200))
        landscape()
        bed()
        for (i, plant) in plants.enumerated() {
            let x = CGFloat(50 + i * 60)
            oval(x, 164, 18, 4, 0x452e29)
            if plant.stage == .empty {
                oval(x, 163, 4, 1.8, 0x271e1b)
            } else {
                drawPlant(plant, at: x)
            }
        }
    }

    private func color(_ rgb: Int) -> CGColor {
        func component(_ shift: Int) -> CGFloat { CGFloat((rgb >> shift) & 255) / 255 }
        return CGColor(red: component(16), green: component(8), blue: component(0), alpha: 1)
    }

    private func oval(
        _ x: CGFloat, _ y: CGFloat, _ rx: CGFloat, _ ry: CGFloat, _ rgb: Int, angle: CGFloat = 0
    ) {
        context.saveGState()
        context.translateBy(x: x, y: y)
        context.rotate(by: angle)
        context.setFillColor(color(rgb))
        context.fillEllipse(in: CGRect(x: -rx, y: -ry, width: 2 * rx, height: 2 * ry))
        context.restoreGState()
    }

    private func shape(_ rgb: Int, _ points: [(CGFloat, CGFloat)]) {
        context.setFillColor(color(rgb))
        context.beginPath()
        context.addLines(between: points.map { CGPoint(x: $0.0, y: $0.1) })
        context.fillPath()
    }

    private func landscape() {
        let sky = night ? [0x18243e, 0x957f94] : [0x95c8d0, 0xffedbe]
        let gradient = CGGradient(
            colorsSpace: CGColorSpaceCreateDeviceRGB(),
            colors: sky.map(color) as CFArray, locations: nil)!
        context.drawLinearGradient(
            gradient, start: .zero, end: CGPoint(x: 0, y: 100), options: .drawsAfterEndLocation)
        oval(269, 39, 19, 19, night ? 0xfff4d7 : 0xfff7d3)
        if night {
            for i in 1...25 {
                oval(CGFloat((i * 97) % 400), CGFloat((i * i * 11) % 59), 0.7, 0.7, 0xf3eacc)
            }
        } else {
            for (x, y) in [(102, 26), (228, 52), (321, 28)] {
                oval(CGFloat(x), CGFloat(y), 28, 1.3, 0xfef1d5)
                oval(CGFloat(x + 9), CGFloat(y - 2), 10, 2.5, 0xfef1d5)
            }
        }
        shape(
            night ? 0x535873 : 0x8caeb3,
            [
                (0, 92), (84, 52), (106, 59), (159, 19), (185, 46), (201, 40), (254, 80), (332, 34),
                (400, 68), (400, 120), (0, 120),
            ])
        shape(
            night ? 0x8990aa : 0xf6f1da, [(124, 45), (159, 19), (185, 46), (158, 32), (150, 41), (146, 36)])
        shape(
            night ? 0x3d485f : 0x628e91,
            [(0, 78), (75, 46), (164, 79), (194, 70), (240, 86), (342, 55), (400, 75), (400, 120), (0, 120)])
        for i in 0...70 {
            let x = CGFloat(i * 6)
            let y = 99 - abs(200 - x) * 0.09
            pine(x, y, CGFloat(10 + i * 17 % 13), night ? 0x243946 : 0x457671)
        }
        oval(187, 109, 255, 15, night ? 0x476681 : 0x97c9ca)
        for i in 1...12 {
            oval(CGFloat(115 + i * 37 % 155), CGFloat(98 + i * 5 % 19), 8, 0.6, night ? 0xa3adbb : 0xffefc4)
        }
        oval(-20, 147, 190, 56, night ? 0x344e49 : 0x7c9d60)
        oval(421, 158, 208, 63, night ? 0x344e49 : 0x7c9d60)
        oval(200, 201, 301, 87, night ? 0x1e413e : 0x527d51)
        for (x, y, h) in [
            (4, 140, 134), (38, 126, 85), (62, 116, 49), (82, 114, 30),
            (336, 115, 44), (358, 120, 75), (388, 134, 115),
        ] {
            pine(CGFloat(x), CGFloat(y), CGFloat(h), night ? 0x142d32 : 0x214e46)
        }
        for i in 1...86 {
            let x = CGFloat(i * 167 % 400)
            let y = CGFloat(127 + i * i * 19 % 74)
            oval(x, y, 1.1, 2.6, i % 7 == 0 ? 0xffcf80 : (night ? 0x476154 : 0x90aa64), angle: x)
        }
    }

    private func pine(_ x: CGFloat, _ y: CGFloat, _ height: CGFloat, _ rgb: Int) {
        context.saveGState()
        context.translateBy(x: x, y: y)
        context.scaleBy(x: height / 100, y: height / 100)
        shape(
            rgb,
            [
                (-2, 0), (-2, -18), (-25, -14), (-11, -44), (-20, -39), (-8, -64), (-14, -60), (0, -100),
                (14, -60), (8, -64), (20, -39), (11, -44), (25, -14), (2, -18), (2, 0),
            ])
        context.restoreGState()
    }

    private func bed() {
        oval(200, 186, 186, 9, night ? 0x122e2f : 0x365e40)
        shape(0x6c3824, [(15, 173), (385, 173), (385, 188), (15, 188)])
        shape(
            night ? 0x976349 : 0xc58350,
            [(15, 173), (34, 144), (366, 144), (385, 173), (385, 185), (15, 185)])
        shape(0x623e2e, [(22, 171), (37, 147), (363, 147), (378, 171)])
        shape(0xefbd83, [(15, 173), (385, 173), (385, 175), (15, 175)])
        for x in [24, 376] { oval(CGFloat(x), 180, 1.6, 1.6, 0x4c3327) }
        for i in 1...52 {
            oval(CGFloat(36 + i * 43 % 327), CGFloat(149 + i * 3 % 21), 1.6, 0.8, 0x916349)
        }
    }

    private func drawPlant(_ plant: Garden.Plant, at x: CGFloat) {
        context.saveGState()
        defer { context.restoreGState() }
        context.translateBy(x: x, y: 163)
        let scale: CGFloat = plant.stage == .sprout ? 0.56 : (plant.stage == .young ? 0.8 : 1)
        context.scaleBy(x: scale, y: scale)
        let mature = plant.stage == .mature
        let sprout = plant.stage == .sprout
        let height: CGFloat = sprout ? 24 : (mature ? 58 : 39)
        shape(0x9dbb58, [(-1.6, 0), (-1, -height), (1, -height), (1.6, 0)])
        let pairs = sprout ? 1 : (plant.variety == .fern ? 7 : (mature ? 3 : 2))
        for i in 0..<pairs {
            let y = -height + 5 + CGFloat(i) * (height - 18) / CGFloat(max(1, pairs - 1))
            let width: CGFloat = plant.variety == .fern ? 2.4 : (plant.variety == .oats ? 3 : 6.6)
            let length: CGFloat = plant.variety == .fern ? CGFloat(6 + i) : 11
            for side: CGFloat in [-1, 1] {
                oval(
                    side * (length - 2), y - 3, length, width, side < 0 ? 0x387340 : 0x649735,
                    angle: -side * 0.56)
                oval(
                    side * (length - 2), y - 5, length - 1, width * 0.64, side < 0 ? 0x8cc551 : 0xc3dc64,
                    angle: -side * 0.56)
            }
        }
        guard mature else { return }
        switch plant.variety {
        case .fern: oval(0, -59, 2.5, 6, 0xb4d867)
        case .basil: oval(0, -60, 6, 9, 0x659c37)
        case .oats:
            for i in 0..<4 {
                let y = CGFloat(-57 - i * 5)
                oval(-3, y, 2, 5, 0xe6ac3a, angle: -0.6)
                oval(3, y, 2, 5, 0xffdd7a, angle: 0.6)
            }
        case .calendula, .nasturtium, .chamomile:
            let petals =
                plant.variety == .chamomile ? 0xfffce9 : (plant.variety == .calendula ? 0xffb631 : 0xf46537)
            for i in 0..<9 {
                let angle = CGFloat(i) * 2 * .pi / 9
                oval(cos(angle) * 7, -59 + sin(angle) * 7, 6, 3.3, petals, angle: angle)
            }
            oval(0, -59, 5, 5, plant.variety == .chamomile ? 0xfabe31 : 0x9f4217)
        }
    }
}
