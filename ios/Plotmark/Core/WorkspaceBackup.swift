import Foundation

enum BackupError: LocalizedError, Equatable {
    case tooLarge, webBackup, unsupported, invalid, unreadable, stale

    var errorDescription: String? {
        switch self {
        case .tooLarge: return "Plotmark backups must be 5 MiB or smaller."
        case .webBackup: return "This backup is for Plotmark on the web. Choose an iPhone backup."
        case .unsupported: return "This version of the iPhone backup is unsupported."
        case .invalid: return "Choose a valid Plotmark iPhone backup. The file or its tasks are invalid."
        case .unreadable: return "Couldn’t read this file. Check that it’s available in Files and try again."
        case .stale: return "Tasks changed since the preview. Open the backup again to review the changes."
        }
    }
}

/// Separate from the private tasks.json document. Foundation's default Date coding
/// preserves fractional seconds since the reference date without rounding to milliseconds.
struct WorkspaceBackup: Sendable {
    static let byteLimit = 5 * 1024 * 1024
    let workspace: Workspace

    private struct Document: Codable {
        static let identifier = "plotmark-ios"
        static let supportedVersion = 1

        let format: String
        let version: Int
        let workspace: Workspace

        init(_ workspace: Workspace) {
            format = Self.identifier
            version = Self.supportedVersion
            self.workspace = workspace
        }

        init(from decoder: Decoder) throws {
            let fields = try decoder.container(keyedBy: CodingKeys.self)
            format = try fields.decode(String.self, forKey: .format)
            if format == "plotmark" { throw BackupError.webBackup }
            guard format == Self.identifier else { throw BackupError.invalid }
            version = try fields.decode(Int.self, forKey: .version)
            guard version == Self.supportedVersion else { throw BackupError.unsupported }
            workspace = try fields.decode(Workspace.self, forKey: .workspace)
            try workspace.validate()
        }
    }

    static func encode(_ workspace: Workspace) throws -> Data {
        try workspace.validate()
        let data = try JSONEncoder().encode(Document(workspace))
        guard data.count <= byteLimit else { throw BackupError.tooLarge }
        return data
    }

    init(data: Data) throws {
        guard data.count <= Self.byteLimit else { throw BackupError.tooLarge }
        do {
            workspace = try JSONDecoder().decode(Document.self, from: data).workspace
        } catch let error as BackupError {
            throw error
        } catch {
            throw BackupError.invalid
        }
    }

    /// Read the selected file in place, without copying an unbounded provider file into the sandbox.
    static func read(from url: URL) throws -> WorkspaceBackup {
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        var error: NSError?
        var result: Result<Data, Error>?
        NSFileCoordinator().coordinate(readingItemAt: url, options: [], error: &error) { localURL in
            result = Result { try readBounded(localURL) }
        }
        guard error == nil, let result else { throw BackupError.unreadable }
        do {
            return try WorkspaceBackup(data: result.get())
        } catch let error as BackupError {
            throw error
        } catch {
            throw BackupError.unreadable
        }
    }

    private static func readBounded(_ url: URL) throws -> Data {
        let values = try url.resourceValues(forKeys: [.isRegularFileKey, .fileSizeKey])
        guard values.isRegularFile == true else { throw BackupError.unreadable }
        guard (values.fileSize ?? 0) <= byteLimit else { throw BackupError.tooLarge }
        let handle = try FileHandle(forReadingFrom: url)
        defer { try? handle.close() }
        var data = Data()
        while let chunk = try handle.read(upToCount: min(64 * 1024, byteLimit + 1 - data.count)),
            !chunk.isEmpty
        {
            data.append(chunk)
            guard data.count <= byteLimit else { throw BackupError.tooLarge }
        }
        return data
    }
}
