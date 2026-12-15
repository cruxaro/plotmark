import UIKit

extension UILabel {
    static func text(_ style: UIFont.TextStyle, color: UIColor = .label) -> UILabel {
        let label = UILabel()
        label.font = .preferredFont(forTextStyle: style)
        label.adjustsFontForContentSizeCategory = true
        label.numberOfLines = 0
        label.textColor = color
        return label
    }
}

extension UIView {
    func pin(to guide: UILayoutGuide) {
        translatesAutoresizingMaskIntoConstraints = false
        NSLayoutConstraint.activate([
            topAnchor.constraint(equalTo: guide.topAnchor),
            leadingAnchor.constraint(equalTo: guide.leadingAnchor),
            trailingAnchor.constraint(equalTo: guide.trailingAnchor),
            bottomAnchor.constraint(equalTo: guide.bottomAnchor),
        ])
    }
}

final class LandscapeView: UIView {
    private var plants: [Garden.Plant] = []

    override init(frame: CGRect) {
        super.init(frame: frame)
        isOpaque = true
        contentMode = .redraw
        isAccessibilityElement = false
        heightAnchor.constraint(equalTo: widthAnchor, multiplier: 0.5).isActive = true
    }

    required init?(coder: NSCoder) { fatalError("Use init(frame:)") }

    func show(_ newPlants: [Garden.Plant]) {
        guard newPlants != plants else { return }
        let animate = !plants.isEmpty && window != nil && !UIAccessibility.isReduceMotionEnabled
        plants = newPlants
        if animate {
            UIView.transition(
                with: self, duration: 0.28, options: [.transitionCrossDissolve, .allowUserInteraction]
            ) {
                self.setNeedsDisplay()
                self.layer.displayIfNeeded()
            }
        } else {
            setNeedsDisplay()
        }
    }

    override func traitCollectionDidChange(_ previousTraitCollection: UITraitCollection?) {
        super.traitCollectionDidChange(previousTraitCollection)
        if traitCollection.hasDifferentColorAppearance(comparedTo: previousTraitCollection) {
            setNeedsDisplay()
        }
    }

    override func draw(_ rect: CGRect) {
        guard let context = UIGraphicsGetCurrentContext() else { return }
        GardenDrawing(context: context, night: traitCollection.userInterfaceStyle == .dark)
            .draw(in: bounds, plants: plants)
    }
}

final class GardenCell: UITableViewCell {
    private let landscape = LandscapeView()
    private let summary = UILabel.text(.subheadline, color: .secondaryLabel)

    override init(style: UITableViewCell.CellStyle, reuseIdentifier: String?) {
        super.init(style: style, reuseIdentifier: reuseIdentifier)
        isAccessibilityElement = true
        accessibilityTraits = .button
        accessibilityLabel = "Garden"
        accessibilityIdentifier = "openGarden"
        let title = UILabel.text(.headline)
        title.text = "Garden"
        let labels = UIStackView(arrangedSubviews: [title, summary])
        labels.axis = .vertical
        labels.spacing = 3
        let arrow = UIImageView(image: UIImage(systemName: "chevron.forward"))
        arrow.tintColor = .secondaryLabel
        arrow.setContentHuggingPriority(.required, for: .horizontal)
        arrow.setContentCompressionResistancePriority(.required, for: .horizontal)
        let row = UIStackView(arrangedSubviews: [labels, arrow])
        row.alignment = .center
        row.spacing = 8
        row.isLayoutMarginsRelativeArrangement = true
        row.directionalLayoutMargins = .init(top: 12, leading: 16, bottom: 14, trailing: 16)
        let stack = UIStackView(arrangedSubviews: [landscape, row])
        stack.axis = .vertical
        contentView.addSubview(stack)
        stack.translatesAutoresizingMaskIntoConstraints = false
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: contentView.leadingAnchor),
            stack.trailingAnchor.constraint(equalTo: contentView.trailingAnchor),
            stack.topAnchor.constraint(equalTo: contentView.topAnchor),
            stack.bottomAnchor.constraint(equalTo: contentView.bottomAnchor),
        ])
    }

    required init?(coder: NSCoder) { fatalError("Use init(style:reuseIdentifier:)") }

    func configure(_ garden: Garden) {
        landscape.show(garden.plants(in: garden.bedCount))
        summary.text = garden.summary
        accessibilityValue = "\(garden.taskCount). \(garden.summary)"
    }
}
