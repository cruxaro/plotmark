struct Garden: Equatable, Sendable {
    enum Variety: String, CaseIterable, Sendable {
        case basil = "Basil"
        case calendula = "Calendula"
        case oats = "Oats"
        case nasturtium = "Nasturtium"
        case fern = "Fern"
        case chamomile = "Chamomile"
    }

    enum Stage: String, CaseIterable, Sendable {
        case empty = "Unplanted"
        case sprout = "Sprout"
        case young = "Young"
        case mature = "Mature"
    }

    struct Plant: Equatable, Sendable {
        let variety: Variety
        let stage: Stage
    }

    static let stepsPerPlant = Stage.allCases.count - 1
    static let stepsPerBed = stepsPerPlant * Variety.allCases.count
    let contributions: Int

    var bedCount: Int { max(1, (contributions + Self.stepsPerBed - 1) / Self.stepsPerBed) }

    func growth(in bed: Int) -> Int {
        min(Self.stepsPerBed, max(0, contributions - (bed - 1) * Self.stepsPerBed))
    }

    // Bed numbers are one-based in the native UI. Slot indices start at zero.
    func plants(in bed: Int) -> [Plant] {
        let varieties = Variety.allCases
        return varieties.indices.map { slot in
            let steps = min(Self.stepsPerPlant, max(0, growth(in: bed) - slot * Self.stepsPerPlant))
            return Plant(variety: varieties[(bed - 1 + slot) % varieties.count], stage: Stage.allCases[steps])
        }
    }

    var summary: String {
        guard let last = plants(in: bedCount).last(where: { $0.stage != .empty }) else {
            return "Complete a task to grow basil."
        }
        return "Bed \(bedCount) · \(last.variety.rawValue) · \(last.stage.rawValue)"
    }

    var taskCount: String { contributions == 1 ? "1 completed task" : "\(contributions) completed tasks" }
}
