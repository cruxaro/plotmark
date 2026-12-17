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

    @Test func backupRestoresExactTasksAndGardenInAnotherStore() async throws {
        try await withFile { url in
            var original = Workspace()
            for index in 0..<21 {
                try original.apply(.add("Plant \(index) 🌿"))
                if index != 1 && index != 4 {
                    let date = Date(timeIntervalSinceReferenceDate: 785_123_456.1234567 - Double(index))
                    try original.apply(.setCompleted(original.tasks[index].id, true), at: date)
                }
            }
            // Start with the original v1 on-disk schema, independent of the export format.
            let json = try JSONEncoder().encode(original)
            try Data(#"{"version":1,"workspace":\#(String(decoding: json, as: UTF8.self))}"#.utf8).write(
                to: url)
            let source = TaskStore(url: url)
            #expect(try await source.load() == original)
            let file = try await source.exportBackup()
            defer { try? FileManager.default.removeItem(at: file) }

            let target = url.appendingPathExtension("other")
            let destination = TaskStore(url: target)
            _ = try await destination.load()
            _ = try await destination.commit(.add("Replace me"))
            let preview = try await destination.preview(WorkspaceBackup.read(from: file))
            #expect(preview.currentCount == 1)
            #expect(preview.replacement.active.map(\.title) == ["Plant 1 🌿", "Plant 4 🌿"])
            #expect(preview.replacement.garden.summary == "Bed 2 · Calendula · Sprout")
            // Confirm exactly the snapshot reviewed, even if the selected file subsequently changes.
            try Data("changed".utf8).write(to: file)
            let restored = try await destination.restore(preview)
            #expect(restored.tasks == original.tasks)
            #expect(restored.completed == original.completed)
            #expect(restored.garden == original.garden)
            #expect(try await TaskStore(url: target).load() == original)
            await #expect(throws: BackupError.stale) { try await destination.restore(preview) }
        }
    }

    @Test func editFinishingAfterPreviewInvalidatesConfirmation() async throws {
        try await withFile { url in
            let store = TaskStore(url: url)
            _ = try await store.load()
            let before = try await store.commit(.add("Seed"))
            let id = try #require(before.tasks.first?.id)
            let empty = try WorkspaceBackup(data: WorkspaceBackup.encode(Workspace()))
            let preview = try await store.preview(empty)
            let edited = try await store.commit(.rename(id, "Seed tray"))
            await #expect(throws: BackupError.stale) { try await store.restore(preview) }
            #expect(try await store.load() == edited)
            #expect(try await TaskStore(url: url).load() == edited)
            let fresh = try await store.preview(empty)
            #expect(try await store.restore(fresh) == Workspace())
        }
    }

    @Test func cancellationLeavesOriginalFileIntact() async throws {
        try await withFile { url in
            let store = TaskStore(url: url)
            _ = try await store.load()
            let before = try await store.commit(.add("Keep"))
            let bytes = try Data(contentsOf: url)
            let backup = try WorkspaceBackup(data: WorkspaceBackup.encode(Workspace()))
            let preview = try await store.preview(backup)
            let attempt = Task {
                withUnsafeCurrentTask { $0?.cancel() }
                return try await store.restore(preview)
            }
            await #expect(throws: CancellationError.self) { try await attempt.value }
            #expect(try Data(contentsOf: url) == bytes)
            #expect(try await store.load() == before)
            #expect(try await TaskStore(url: url).load() == before)
        }
    }

    @Test func failedReplacementPreservesExistingFileAndSnapshot() async throws {
        try await withFile { url in
            let store = TaskStore(url: url)
            _ = try await store.load()
            let before = try await store.commit(.add("Keep"))
            let bytes = try Data(contentsOf: url)
            let backup = try WorkspaceBackup(data: WorkspaceBackup.encode(Workspace()))
            let preview = try await store.preview(backup)
            let directory = url.deletingLastPathComponent().path
            try FileManager.default.setAttributes([.posixPermissions: 0o500], ofItemAtPath: directory)
            defer {
                try? FileManager.default.setAttributes([.posixPermissions: 0o700], ofItemAtPath: directory)
            }
            await #expect(throws: CocoaError.self) { try await store.restore(preview) }
            #expect(try Data(contentsOf: url) == bytes)
            #expect(try await store.load() == before)
            #expect(try await TaskStore(url: url).load() == before)
        }
    }

    @Test func invalidImportsCannotReplaceWorkspace() async throws {
        try await withFile { url in
            let store = TaskStore(url: url)
            _ = try await store.load()
            let before = try await store.commit(.add("Keep"))
            let bytes = try Data(contentsOf: url)
            let file = url.appendingPathExtension("backup")
            #expect(throws: BackupError.unreadable) { try WorkspaceBackup.read(from: file) }
            let open = #"{"id":"15617955-5905-44FA-8B1C-43525DDB985E","title":"Read","status":{"open":{}}}"#
            let cases: [(String, BackupError)] = [
                ("{", .invalid),
                (
                    #"{"format":"plotmark","version":1,"tasks":[],"growth":[],"history":[],"presentation":[]}"#,
                    .webBackup
                ),
                (#"{"format":"other","version":1,"workspace":{"tasks":[]}}"#, .invalid),
                (#"{"format":"plotmark-ios","version":2}"#, .unsupported),
                (#"{"format":"plotmark-ios","version":1,"workspace":{}}"#, .invalid),
            ]
            for (text, error) in cases {
                try Data(text.utf8).write(to: file)
                #expect(throws: error) { try WorkspaceBackup.read(from: file) }
            }
            for tasks in [
                "\(open),\(open)", open.replacingOccurrences(of: "Read", with: " "),
                open.replacingOccurrences(of: "Read", with: " Read"),
                open.replacingOccurrences(of: "Read", with: String(repeating: "🌱", count: 121)),
                open.replacingOccurrences(of: "open", with: "completed"),
            ] {
                let text = #"{"format":"plotmark-ios","version":1,"workspace":{"tasks":[\#(tasks)]}}"#
                #expect(throws: BackupError.invalid) { try WorkspaceBackup(data: Data(text.utf8)) }
            }
            var data = try WorkspaceBackup.encode(before)
            data.append(Data(repeating: 32, count: WorkspaceBackup.byteLimit - data.count))
            try data.write(to: file)
            #expect(try WorkspaceBackup.read(from: file).workspace == before)
            data.append(32)
            try data.write(to: file)
            #expect(throws: BackupError.tooLarge) { try WorkspaceBackup.read(from: file) }
            #expect(try Data(contentsOf: url) == bytes)
            #expect(try await store.load() == before)
            #expect(try await TaskStore(url: url).load() == before)
        }
    }
}
