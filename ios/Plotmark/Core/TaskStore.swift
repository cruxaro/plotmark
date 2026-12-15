import Foundation

/// Single writer for the app's one scene. Only publish a snapshot after its atomic write succeeds.
actor TaskStore {
    private struct Document: Codable {
        let version: Int
        let workspace: Workspace
    }

    private let url: URL
    private var current: Workspace?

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
        let data = try JSONEncoder().encode(Document(version: 1, workspace: next))
        try FileManager.default.createDirectory(
            at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try data.write(to: url, options: .atomic)
        current = next
        return next
    }
}
