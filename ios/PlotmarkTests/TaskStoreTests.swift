import Foundation
import Testing

@testable import Plotmark

struct TaskStoreTests {
    private func withFile(_ test: (URL) async throws -> Void) async throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        try await test(folder.appendingPathComponent("tasks.json"))
    }

    @Test func relaunchAfterEditingCompletingAndReopening() async throws {
        try await withFile { url in
            let store = TaskStore(url: url)
            let initial = try await store.load()
            #expect(initial.tasks.isEmpty)
            let created = try await store.commit(.add("Read"))
            let id = try #require(created.tasks.first?.id)
            _ = try await store.commit(.setCompleted(id, true))
            let edited = try await store.commit(.rename(id, "Read chapter 2"))
            let relaunched = TaskStore(url: url)
            let saved = try await relaunched.load()
            #expect(saved == edited)
            #expect(saved.garden.contributions == 1)
            _ = try await relaunched.commit(.setCompleted(id, false))
            let reopened = try await TaskStore(url: url).load()
            #expect(reopened.active.first?.title == "Read chapter 2")
            #expect(reopened.garden.contributions == 0)
        }
    }

    @Test func reopeningAcrossTheBedBoundarySurvivesReload() async throws {
        try await withFile { url in
            let store = TaskStore(url: url)
            _ = try await store.load()
            for index in 1...19 {
                let draft = try await store.commit(.add("Item \(index)"))
                let id = try #require(draft.active.first?.id)
                _ = try await store.commit(.setCompleted(id, true))
            }
            let loaded = try await store.load()
            #expect(loaded.garden.summary == "Bed 2 · Calendula · Sprout")
            let first = try #require(loaded.tasks.first)
            _ = try await store.commit(.setCompleted(first.id, false))
            let restored = try await TaskStore(url: url).load()
            #expect(restored.garden.bedCount == 1)
            #expect(restored.garden.growth(in: 1) == 18)
            #expect(restored.active.map(\.id) == [first.id])
        }
    }

    @Test func concurrentCompletionsCountOnce() async throws {
        try await withFile { url in
            let store = TaskStore(url: url)
            _ = try await store.load()
            let state = try await store.commit(.add("Water"))
            let id = try #require(state.active.first?.id)
            async let a = store.commit(.setCompleted(id, true))
            async let b = store.commit(.setCompleted(id, true))
            let (first, second) = try await (a, b)
            #expect(first == second)
            #expect(first.garden.contributions == 1)
        }
    }

    @Test func rejectedFilesRemainIntactAndLoadCanRetry() async throws {
        try await withFile { url in
            let store = TaskStore(url: url)
            let task = #"{"title":"Read","id":"15617955-5905-44FA-8B1C-43525DDB985E","status":{"open":{}}}"#
            let invalid = [
                "{",
                #"{"version":2,"workspace":{"tasks":[]}}"#,
                #"{"version":1,"workspace":{"tasks":[\#(task),\#(task)]}}"#,
                #"{"version":1,"workspace":{"tasks":[{"title":"Missing status"}]}}"#,
            ]
            for text in invalid {
                let data = Data(text.utf8)
                try data.write(to: url)
                await #expect(throws: (any Error).self) { try await store.load() }
                await #expect(throws: WorkspaceError.notLoaded) { try await store.commit(.add("New")) }
                #expect(try Data(contentsOf: url) == data)
            }
            try Data(#"{"version":1,"workspace":{"tasks":[]}}"#.utf8).write(to: url)
            let loaded = try await store.load()
            #expect(loaded.tasks.isEmpty)
        }
    }

    @Test func failedWriteDoesNotPublishOrDuplicateChanges() async throws {
        try await withFile { url in
            let store = TaskStore(url: url)
            let original = try await store.load()
            try FileManager.default.createDirectory(at: url, withIntermediateDirectories: false)
            await #expect(throws: (any Error).self) { try await store.commit(.add("Pack")) }
            let afterFailure = try await store.load()
            #expect(afterFailure == original)
            try FileManager.default.removeItem(at: url)
            let saved = try await store.commit(.add("Pack"))
            #expect(saved.tasks.count == 1)
        }
    }
}
