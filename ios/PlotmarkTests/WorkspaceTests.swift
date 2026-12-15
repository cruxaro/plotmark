import Foundation
import Testing

@testable import Plotmark

struct WorkspaceTests {
    @Test func createAndEditKeepIdentityAndOrder() throws {
        var state = Workspace()
        try state.apply(.add("  Water the mint  "))
        let first = try #require(state.active.first)
        #expect(first.title == "Water the mint")
        try state.apply(.add("Water the mint"))
        try state.apply(.rename(first.id, "  Water the basil\n"))
        #expect(state.active.map(\.title) == ["Water the basil", "Water the mint"])
        #expect(state.active.first?.id == first.id)
        #expect(state.garden.contributions == 0)
        #expect(throws: WorkspaceError.missingTask) { try state.apply(.rename(UUID(), "Lost")) }
    }

    @Test func validateTrimmedUTF16Length() throws {
        var state = Workspace()
        let limit = String(repeating: "🌲", count: 120)
        try state.apply(.add(" \(limit) "))
        let first = try #require(state.tasks.first)
        for invalid in ["", "  \t\n", "\u{FEFF}", limit + "x"] {
            #expect(throws: WorkspaceError.invalidTitle) { try state.apply(.add(invalid)) }
            #expect(throws: WorkspaceError.invalidTitle) { try state.apply(.rename(first.id, invalid)) }
        }
        #expect(state.tasks == [first])
    }

    @Test func completionIsIdempotentAndReversible() throws {
        var state = Workspace()
        try state.apply(.add("Sketch"))
        let id = try #require(state.active.first?.id)
        let date = Date(timeIntervalSince1970: 123)
        try state.apply(.setCompleted(id, true), at: date)
        let changed = try state.apply(.setCompleted(id, true))
        #expect(!changed)
        try state.apply(.rename(id, "Sketch a fern"))
        #expect(state.completed.first?.completedAt == date)
        #expect(state.garden.contributions == 1)
        #expect(state.active.isEmpty)
        try state.apply(.setCompleted(id, false))
        let reopenedAgain = try state.apply(.setCompleted(id, false))
        #expect(!reopenedAgain)
        #expect(state.active.first?.title == "Sketch a fern")
        #expect(state.garden.contributions == 0)
        try state.apply(.setCompleted(id, true))
        #expect(state.garden.contributions == 1)
    }

    @Test func completedOrderAndReturnToActive() throws {
        var state = Workspace()
        for item in ["First", "Second", "Third"] { try state.apply(.add(item)) }
        for index in [1, 0] {
            try state.apply(
                .setCompleted(state.tasks[index].id, true), at: Date(timeIntervalSince1970: Double(2 - index))
            )
        }
        #expect(state.completed.map(\.title) == ["First", "Second"])
        try state.apply(.setCompleted(state.tasks[0].id, false))
        #expect(state.active.map(\.title) == ["First", "Third"])
    }

    @Test func gardenMatchesWebBeds() {
        for (count, stage) in [Garden.Stage.empty, .sprout, .young, .mature].enumerated() {
            let garden = Garden(contributions: count)
            #expect(garden.plants(in: 1)[0] == Garden.Plant(variety: .basil, stage: stage))
            #expect(garden.plants(in: 1)[1].stage == .empty)
        }
        let full = Garden(contributions: 18)
        #expect(full.bedCount == 1)
        #expect(full.plants(in: 1).allSatisfy { $0.stage == .mature })
        let next = Garden(contributions: 19)
        #expect(next.bedCount == 2)
        #expect(next.growth(in: 1) == 18)
        #expect(next.growth(in: 2) == 1)
        #expect(next.plants(in: 2).first == Garden.Plant(variety: .calendula, stage: .sprout))
        #expect(next.summary == "Bed 2 · Calendula · Sprout")
        #expect(Garden(contributions: 109).plants(in: 7) == Garden(contributions: 1).plants(in: 1))
    }
}
