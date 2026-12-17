import Foundation

/// Single writer for the app's one scene. Only publish a snapshot after its atomic write succeeds.
actor TaskStore {
    private struct Document: Codable {
        let version: Int
        let workspace: Workspace
    }

    struct RestorePreview: Sendable {
        let currentCount: Int
        let replacement: Workspace
        fileprivate let revision: UUID
    }

    private let url: URL
    private var current: Workspace?
    private var revision = UUID()

    init(url: URL) {
        self.url = url
    }

    func load() throws -> Workspace {
        if let current { return current }
        let data: Data
        do {
            data = try Data(contentsOf: url)
        } catch CocoaError.fileReadNoSuchFile {
            let empty = Workspace()
            current = empty
            return empty
        }

        let document = try JSONDecoder().decode(Document.self, from: data)
        guard document.version == 1 else { throw WorkspaceError.unsupportedVersion }
        try document.workspace.validate()
        current = document.workspace
        return document.workspace
    }

    func commit(_ change: Change) throws -> Workspace {
        guard var next = current else { throw WorkspaceError.notLoaded }
        guard try next.apply(change) else { return next }
        return try persist(next)
    }

    func exportBackup() throws -> URL {
        guard let current else { throw WorkspaceError.notLoaded }
        let data = try WorkspaceBackup.encode(current)
        let file = URL.temporaryDirectory.appendingPathComponent(
            "Plotmark-\(UUID().uuidString.prefix(8)).json")
        try data.write(to: file, options: .withoutOverwriting)
        return file
    }

    func preview(_ backup: WorkspaceBackup) throws -> RestorePreview {
        guard let current else { throw WorkspaceError.notLoaded }
        return RestorePreview(
            currentCount: current.tasks.count, replacement: backup.workspace, revision: revision)
    }

    func restore(_ preview: RestorePreview) throws -> Workspace {
        // No suspension between checking the reviewed revision and publishing the replacement.
        guard preview.revision == revision else { throw BackupError.stale }
        try Task.checkCancellation()
        return try persist(preview.replacement)
    }

    private func persist(_ next: Workspace) throws -> Workspace {
        let data = try JSONEncoder().encode(Document(version: 1, workspace: next))
        try FileManager.default.createDirectory(
            at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try data.write(to: url, options: .atomic)
        current = next
        revision = UUID()
        return next
    }
}
