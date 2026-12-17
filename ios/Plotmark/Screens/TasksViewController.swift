import UIKit
import UniformTypeIdentifiers

private enum Section: Hashable {
    case overview, active, completed
}

private enum Row: Hashable {
    case garden, empty, retry
    case task(UUID)
}

private final class TaskDataSource: UITableViewDiffableDataSource<Section, Row> {
    override func tableView(_ tableView: UITableView, titleForHeaderInSection section: Int) -> String? {
        let sections = snapshot().sectionIdentifiers
        guard sections.indices.contains(section) else { return nil }
        switch sections[section] {
        case .active: return "Active"
        case .completed: return "Completed"
        default: return nil
        }
    }
}

final class TasksViewController: UITableViewController {
    private let store: TaskStore
    private var workspace: Workspace?
    private var tasksByID: [UUID: Todo] = [:]
    private var temporaryExport: URL?
    private var busy = false {
        didSet {
            let enabled = !busy && workspace != nil
            navigationItem.leftBarButtonItem?.isEnabled = enabled
            navigationItem.rightBarButtonItem?.isEnabled = enabled
        }
    }
    private var source: TaskDataSource!
    private let spinner = UIActivityIndicatorView(style: .medium)

    init(store: TaskStore) {
        self.store = store
        super.init(style: .insetGrouped)
        title = "Tasks"
    }

    required init?(coder: NSCoder) { fatalError("Use init(store:)") }

    override func viewDidLoad() {
        super.viewDidLoad()
        let add = UIBarButtonItem(barButtonSystemItem: .add, target: self, action: #selector(addTask))
        add.accessibilityLabel = "Add task"
        add.accessibilityIdentifier = "addTask"
        navigationItem.rightBarButtonItem = add
        navigationItem.leftBarButtonItem = backupMenu()
        tableView.rowHeight = UITableView.automaticDimension
        tableView.estimatedRowHeight = 64
        tableView.register(TaskCell.self, forCellReuseIdentifier: "task")
        tableView.register(GardenCell.self, forCellReuseIdentifier: "garden")
        tableView.register(UITableViewCell.self, forCellReuseIdentifier: "message")
        source = TaskDataSource(tableView: tableView) { [weak self] table, path, row in
            self?.cell(in: table, at: path, for: row)
        }
        load()
    }

    private func cell(in table: UITableView, at path: IndexPath, for row: Row) -> UITableViewCell {
        switch row {
        case .garden:
            let cell = table.dequeueReusableCell(withIdentifier: "garden", for: path) as! GardenCell
            if let garden = workspace?.garden { cell.configure(garden) }
            return cell
        case .task(let id):
            guard let task = tasksByID[id] else { return UITableViewCell() }
            let cell = table.dequeueReusableCell(withIdentifier: "task", for: path) as! TaskCell
            cell.configure(task) { [weak self] in
                self?.setCompleted(task.completedAt == nil, for: task.id)
            } edit: { [weak self] in
                self?.edit(task)
            }
            return cell
        case .empty, .retry:
            let cell = table.dequeueReusableCell(withIdentifier: "message", for: path)
            var text = cell.defaultContentConfiguration()
            text.text = row == .empty ? "Add your first task" : "Couldn’t open tasks"
            text.textProperties.font = .preferredFont(forTextStyle: .headline)
            text.textProperties.numberOfLines = 0
            text.secondaryText = row == .empty ? nil : "Your file is unchanged. Tap to try again."
            text.secondaryTextProperties.numberOfLines = 0
            text.image = UIImage(systemName: row == .empty ? "plus.circle" : "arrow.clockwise")
            text.imageProperties.tintColor = .label
            text.directionalLayoutMargins = .init(top: 16, leading: 16, bottom: 16, trailing: 16)
            cell.contentConfiguration = text
            cell.accessibilityTraits = .button
            return cell
        }
    }

    private func load() {
        busy = true
        tableView.backgroundView = spinner
        spinner.startAnimating()
        source.apply(NSDiffableDataSourceSnapshot<Section, Row>(), animatingDifferences: false)
        Task {
            defer {
                spinner.stopAnimating()
                busy = false
            }
            do {
                let state = try await store.load()
                display(state)
            } catch {
                var snapshot = NSDiffableDataSourceSnapshot<Section, Row>()
                snapshot.appendSections([.overview])
                snapshot.appendItems([.retry])
                await source.apply(snapshot, animatingDifferences: false)
            }
        }
    }

    private func display(_ state: Workspace) {
        let previous = workspace
        workspace = state
        let changed = state.tasks.filter { task in
            guard let old = tasksByID[task.id] else { return false }
            return old != task
        }
        tasksByID = Dictionary(uniqueKeysWithValues: state.tasks.map { ($0.id, $0) })
        var snapshot = NSDiffableDataSourceSnapshot<Section, Row>()
        snapshot.appendSections([.overview])
        snapshot.appendItems([.garden])
        if previous != nil && previous?.garden != state.garden { snapshot.reconfigureItems([.garden]) }
        let active = state.active
        let completed = state.completed
        if !active.isEmpty || completed.isEmpty {
            snapshot.appendSections([.active])
            snapshot.appendItems(active.isEmpty ? [.empty] : active.map { .task($0.id) })
        }
        if !completed.isEmpty {
            snapshot.appendSections([.completed])
            snapshot.appendItems(completed.map { .task($0.id) })
        }
        snapshot.reconfigureItems(changed.map { .task($0.id) })
        source.apply(
            snapshot, animatingDifferences: previous != nil && !UIAccessibility.isReduceMotionEnabled)
    }

    override func tableView(_ tableView: UITableView, didSelectRowAt indexPath: IndexPath) {
        tableView.deselectRow(at: indexPath, animated: false)
        guard !busy, let row = source.itemIdentifier(for: indexPath) else { return }
        switch row {
        case .empty: addTask()
        case .retry: load()
        case .task(let id):
            if let task = tasksByID[id] { edit(task) }
        case .garden:
            if let garden = workspace?.garden {
                navigationController?.pushViewController(
                    GardenViewController(garden: garden), animated: !UIAccessibility.isReduceMotionEnabled)
            }
        }
    }

    @objc private func addTask() { edit(nil) }

    private func edit(_ task: Todo?) {
        guard !busy, presentedViewController == nil else { return }
        let editor = EditorViewController(task: task) { [weak self] draft in
            guard let self else { return }
            let change = task.map { Change.rename($0.id, draft) } ?? .add(draft)
            self.busy = true
            defer { self.busy = false }
            let state = try await self.store.commit(change)
            self.display(state)
        }
        let sheet = UINavigationController(rootViewController: editor)
        present(sheet, animated: !UIAccessibility.isReduceMotionEnabled)
    }

    private func setCompleted(_ completed: Bool, for id: UUID) {
        guard !busy, presentedViewController == nil else { return }
        busy = true
        Task { [self] in
            defer { busy = false }
            do {
                let state = try await store.commit(.setCompleted(id, completed))
                display(state)
                let action = completed ? "Completed." : "Reopened."
                UIAccessibility.post(
                    notification: .announcement, argument: "\(action) \(state.garden.summary)")
            } catch {
                let alert = UIAlertController(
                    title: "Couldn’t save change", message: "The task and garden are unchanged.",
                    preferredStyle: .alert)
                alert.addAction(UIAlertAction(title: "Cancel", style: .cancel))
                alert.addAction(
                    UIAlertAction(title: "Retry", style: .default) { [weak self] _ in
                        self?.setCompleted(completed, for: id)
                    })
                present(alert, animated: !UIAccessibility.isReduceMotionEnabled)
            }
        }
    }
}

extension TasksViewController: UIDocumentPickerDelegate, UIAdaptivePresentationControllerDelegate {
    private func backupMenu() -> UIBarButtonItem {
        let export = UIAction(title: "Export Backup", image: UIImage(systemName: "square.and.arrow.up")) {
            [weak self] _ in self?.exportBackup()
        }
        let restore = UIAction(title: "Restore Backup", image: UIImage(systemName: "square.and.arrow.down")) {
            [weak self] _ in self?.chooseBackup()
        }
        let item = UIBarButtonItem(
            image: UIImage(systemName: "folder"), menu: UIMenu(children: [export, restore]))
        item.accessibilityLabel = "Workspace backups"
        item.accessibilityIdentifier = "backups"
        return item
    }

    private func exportBackup() {
        guard !busy, presentedViewController == nil else { return }
        busy = true
        Task {
            defer { busy = false }
            do {
                let file = try await store.exportBackup()
                temporaryExport = file
                let picker = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
                picker.delegate = self
                picker.presentationController?.delegate = self
                present(picker, animated: !UIAccessibility.isReduceMotionEnabled)
            } catch {
                showBackupError(error, exporting: true)
            }
        }
    }

    private func chooseBackup() {
        guard !busy, presentedViewController == nil else { return }
        let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.json], asCopy: false)
        picker.delegate = self
        present(picker, animated: !UIAccessibility.isReduceMotionEnabled)
    }

    private func discardExport() {
        if let temporaryExport {
            try? FileManager.default.removeItem(at: temporaryExport)
            self.temporaryExport = nil
        }
    }

    func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
        discardExport()
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        discardExport()
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        if temporaryExport != nil {
            discardExport()
            return
        }
        guard let url = urls.first else { return }
        busy = true
        Task {
            defer { busy = false }
            do {
                let backup = try await Task.detached { try WorkspaceBackup.read(from: url) }.value
                let preview = try await store.preview(backup)
                showPreview(preview)
            } catch {
                showBackupError(error)
            }
        }
    }

    private func showPreview(_ preview: TaskStore.RestorePreview) {
        let state = preview.replacement
        let garden = state.garden
        let steps = garden.growth(in: garden.bedCount)
        let count = preview.currentCount == 1 ? "1 task" : "\(preview.currentCount) tasks"
        let message = """
            \(state.tasks.count - garden.contributions) active · \(garden.contributions) completed
            \(garden.summary)
            \(steps) of \(Garden.stepsPerBed) growth stages

            This will replace \(count) and the garden on this iPhone. You can’t undo this.
            """
        let alert = UIAlertController(title: "Restore backup?", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel))
        alert.addAction(
            UIAlertAction(title: "Replace Workspace", style: .destructive) { [weak self] _ in
                self?.restore(preview)
            })
        present(alert, animated: !UIAccessibility.isReduceMotionEnabled)
    }

    private func restore(_ preview: TaskStore.RestorePreview) {
        busy = true
        Task {
            defer { busy = false }
            do {
                let state = try await store.restore(preview)
                display(state)
                UIAccessibility.post(notification: .announcement, argument: "Workspace restored.")
            } catch {
                showBackupError(error)
            }
        }
    }

    private func showBackupError(_ error: Error, exporting: Bool = false) {
        let title = exporting ? "Couldn’t export backup" : "Couldn’t restore backup"
        let reason = (error as? BackupError)?.errorDescription ?? "Check available storage and try again."
        let alert = UIAlertController(
            title: title, message: "\(reason) Your workspace is unchanged.", preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default))
        present(alert, animated: !UIAccessibility.isReduceMotionEnabled)
    }
}
