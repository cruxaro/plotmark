import UIKit

final class EditorViewController: UIViewController, UITextFieldDelegate {
    private let field = UITextField()
    private let hint = UILabel.text(.footnote, color: .secondaryLabel)
    private let original: String?
    private let saveDraft: (String) async throws -> Void
    private var saving = false

    init(task: Todo?, save: @escaping (String) async throws -> Void) {
        original = task?.title
        saveDraft = save
        super.init(nibName: nil, bundle: nil)
        title = task == nil ? "New task" : "Edit task"
    }

    required init?(coder: NSCoder) { fatalError("Use init(task:save:)") }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemGroupedBackground
        navigationItem.leftBarButtonItem = UIBarButtonItem(
            barButtonSystemItem: .cancel, target: self, action: #selector(cancel))
        navigationItem.rightBarButtonItem = UIBarButtonItem(
            barButtonSystemItem: .save, target: self, action: #selector(save))
        navigationItem.rightBarButtonItem?.accessibilityIdentifier = "saveTask"
        field.delegate = self
        field.text = original
        field.placeholder = "Task title"
        field.accessibilityLabel = "Task title"
        field.accessibilityIdentifier = "taskTitle"
        field.font = .preferredFont(forTextStyle: .body)
        field.adjustsFontForContentSizeCategory = true
        field.borderStyle = .roundedRect
        field.backgroundColor = .secondarySystemGroupedBackground
        field.clearButtonMode = .whileEditing
        field.returnKeyType = .done
        field.autocapitalizationType = .sentences
        field.addTarget(self, action: #selector(validateTitle), for: .editingChanged)
        let label = UILabel.text(.headline)
        label.text = "Title"
        label.isAccessibilityElement = false
        let form = UIStackView(arrangedSubviews: [label, field, hint])
        form.axis = .vertical
        form.spacing = 10
        let scroll = UIScrollView()
        scroll.translatesAutoresizingMaskIntoConstraints = false
        scroll.contentInsetAdjustmentBehavior = .never
        view.addSubview(scroll)
        scroll.addSubview(form)
        form.pin(to: scroll.contentLayoutGuide)
        NSLayoutConstraint.activate([
            scroll.leadingAnchor.constraint(equalTo: view.layoutMarginsGuide.leadingAnchor),
            scroll.trailingAnchor.constraint(equalTo: view.layoutMarginsGuide.trailingAnchor),
            scroll.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            scroll.bottomAnchor.constraint(equalTo: view.keyboardLayoutGuide.topAnchor),
            form.widthAnchor.constraint(equalTo: scroll.frameLayoutGuide.widthAnchor),
            field.heightAnchor.constraint(greaterThanOrEqualToConstant: 48),
        ])
        form.isLayoutMarginsRelativeArrangement = true
        form.directionalLayoutMargins = .init(top: 20, leading: 0, bottom: 20, trailing: 0)
        validateTitle()
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        field.becomeFirstResponder()
    }

    func textFieldShouldReturn(_ textField: UITextField) -> Bool {
        save()
        return false
    }

    @objc private func validateTitle() {
        let draft = field.text ?? ""
        let title = try? Todo.normalized(draft)
        navigationItem.rightBarButtonItem?.isEnabled = !saving && title != nil && title != original
        navigationController?.isModalInPresentation = saving || draft != (original ?? "")
        hint.text =
            title == nil && !draft.isEmpty ? "Enter a title of 1 to 240 characters." : "Up to 240 characters."
        field.accessibilityHint = hint.text
    }

    @objc private func cancel() {
        if !saving { dismiss(animated: !UIAccessibility.isReduceMotionEnabled) }
    }

    @objc private func save() {
        guard !saving, let draft = try? Todo.normalized(field.text ?? ""), draft != original else { return }
        saving = true
        field.isEnabled = false
        navigationItem.leftBarButtonItem?.isEnabled = false
        validateTitle()
        Task {
            do {
                try await saveDraft(draft)
                dismiss(animated: !UIAccessibility.isReduceMotionEnabled)
            } catch {
                saving = false
                field.isEnabled = true
                navigationItem.leftBarButtonItem?.isEnabled = true
                validateTitle()
                hint.text = "Couldn’t save. Your draft is here. Check storage and try Save again."
                field.accessibilityHint = hint.text
                UIAccessibility.post(notification: .announcement, argument: hint.text)
            }
        }
    }
}
