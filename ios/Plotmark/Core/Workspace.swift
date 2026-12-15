import Foundation

struct Todo: Codable, Equatable, Identifiable, Sendable {
    enum Status: Codable, Equatable, Sendable {
        case open
        case completed(Date)
    }

    let id: UUID
    var title: String
    var status: Status = .open

    var completedAt: Date? {
        if case .completed(let date) = status { return date }
        return nil
    }

    static let titleLimit = 240

    static func normalized(_ draft: String) throws -> String {
        let text = draft.trimmingCharacters(
            in: .whitespacesAndNewlines.union(CharacterSet(charactersIn: "\u{FEFF}")))
        guard !text.isEmpty, text.utf16.count <= titleLimit else { throw WorkspaceError.invalidTitle }
        return text
    }
}

enum WorkspaceError: Error, Equatable {
    case invalidTitle, missingTask, invalidFile, unsupportedVersion, notLoaded
}

enum Change: Sendable {
    case add(String)
    case rename(UUID, String)
    case setCompleted(UUID, Bool)
}

struct Workspace: Codable, Equatable, Sendable {
    private(set) var tasks: [Todo] = []

    var active: [Todo] { tasks.filter { $0.completedAt == nil } }
    var completed: [Todo] {
        tasks.filter { $0.completedAt != nil }.sorted {
            ($0.completedAt ?? .distantPast) > ($1.completedAt ?? .distantPast)
        }
    }

    var garden: Garden {
        Garden(contributions: tasks.lazy.filter { $0.completedAt != nil }.count)
    }

    func validate() throws {
        guard Set(tasks.map(\.id)).count == tasks.count else { throw WorkspaceError.invalidFile }
        for task in tasks {
            guard try Todo.normalized(task.title) == task.title else { throw WorkspaceError.invalidFile }
        }
    }

    @discardableResult
    mutating func apply(_ change: Change, at date: Date = Date()) throws -> Bool {
        switch change {
        case .add(let draft):
            tasks.append(Todo(id: UUID(), title: try Todo.normalized(draft)))
        case .rename(let id, let draft):
            let index = try index(of: id)
            let title = try Todo.normalized(draft)
            guard title != tasks[index].title else { return false }
            tasks[index].title = title
        case .setCompleted(let id, let completed):
            let index = try index(of: id)
            guard (tasks[index].completedAt != nil) != completed else { return false }
            tasks[index].status = completed ? .completed(date) : .open
        }
        return true
    }

    private func index(of id: UUID) throws -> Int {
        guard let index = tasks.firstIndex(where: { $0.id == id }) else { throw WorkspaceError.missingTask }
        return index
    }
}
