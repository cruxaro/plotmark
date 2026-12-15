import UIKit

private final class TaskTitle: UILabel {
    var edit: (() -> Void)?

    override func accessibilityActivate() -> Bool {
        edit?()
        return true
    }
}

final class TaskCell: UITableViewCell {
    private let check = UIButton(type: .system)
    private let title = TaskTitle()
    private var changeCompletion: (() -> Void)?

    override init(style: UITableViewCell.CellStyle, reuseIdentifier: String?) {
        super.init(style: style, reuseIdentifier: reuseIdentifier)
        isAccessibilityElement = false
        check.addTarget(self, action: #selector(completeOrReopen), for: .touchUpInside)
        check.setPreferredSymbolConfiguration(.init(pointSize: 23, weight: .regular), forImageIn: .normal)
        check.accessibilityIdentifier = "completion"
        title.font = .preferredFont(forTextStyle: .body)
        title.adjustsFontForContentSizeCategory = true
        title.numberOfLines = 0
        title.isAccessibilityElement = true
        title.accessibilityTraits = .button
        title.accessibilityIdentifier = "editTask"
        accessibilityElements = [check, title]
        accessoryType = .disclosureIndicator
        let row = UIStackView(arrangedSubviews: [check, title])
        row.spacing = 6
        row.alignment = .center
        contentView.directionalLayoutMargins = .init(top: 6, leading: 8, bottom: 6, trailing: 4)
        contentView.addSubview(row)
        row.pin(to: contentView.layoutMarginsGuide)
        NSLayoutConstraint.activate([
            check.widthAnchor.constraint(equalToConstant: 44),
            check.heightAnchor.constraint(equalToConstant: 44),
        ])
    }

    required init?(coder: NSCoder) { fatalError("Use init(style:reuseIdentifier:)") }

    func configure(_ task: Todo, change: @escaping () -> Void, edit: @escaping () -> Void) {
        let done = task.completedAt != nil
        changeCompletion = change
        title.edit = edit
        title.attributedText = NSAttributedString(
            string: task.title,
            attributes: [.strikethroughStyle: done ? NSUnderlineStyle.single.rawValue : 0]
        )
        title.textColor = done ? .secondaryLabel : .label
        title.accessibilityLabel = "Edit \(task.title)"
        title.accessibilityValue = done ? "Completed" : "Active"
        check.setImage(UIImage(systemName: done ? "checkmark.circle.fill" : "circle"), for: .normal)
        check.tintColor = done ? .label : .secondaryLabel
        check.accessibilityLabel = done ? "Reopen \(task.title)" : "Complete \(task.title)"
    }

    @objc private func completeOrReopen() { changeCompletion?() }
}
