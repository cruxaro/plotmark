import UIKit

final class GardenViewController: UIViewController {
    private let garden: Garden
    private var bed: Int
    private let landscape = LandscapeView()
    private let heading = UILabel.text(.title2)
    private let steps = UILabel.text(.subheadline, color: .secondaryLabel)
    private let progress = UIProgressView(progressViewStyle: .default)
    private let plantList = UIStackView()
    private let previousBedButton = UIButton(type: .system)
    private let nextBedButton = UIButton(type: .system)

    init(garden: Garden) {
        self.garden = garden
        bed = garden.bedCount
        super.init(nibName: nil, bundle: nil)
        title = "Garden"
    }

    required init?(coder: NSCoder) { fatalError("Use init(garden:)") }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemGroupedBackground
        let scroll = UIScrollView()
        scroll.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(scroll)
        scroll.pin(to: view.safeAreaLayoutGuide)
        scroll.contentInsetAdjustmentBehavior = .never

        landscape.layer.cornerRadius = 18
        landscape.layer.cornerCurve = .continuous
        landscape.clipsToBounds = true
        let count = UILabel.text(.headline)
        count.text = garden.taskCount
        count.accessibilityIdentifier = "gardenTotal"
        heading.accessibilityTraits.insert(.header)
        heading.accessibilityIdentifier = "bedTitle"
        progress.progressTintColor = .label
        progress.isAccessibilityElement = false
        steps.accessibilityIdentifier = "bedGrowth"
        previousBedButton.setImage(UIImage(systemName: "chevron.backward"), for: .normal)
        previousBedButton.accessibilityLabel = "Previous bed"
        previousBedButton.addTarget(self, action: #selector(back), for: .touchUpInside)
        nextBedButton.setImage(UIImage(systemName: "chevron.forward"), for: .normal)
        nextBedButton.accessibilityLabel = "Next bed"
        nextBedButton.addTarget(self, action: #selector(forward), for: .touchUpInside)
        let controls = UIStackView(arrangedSubviews: [heading])
        controls.alignment = .center
        if garden.bedCount > 1 {
            for button in [previousBedButton, nextBedButton] {
                button.widthAnchor.constraint(equalToConstant: 44).isActive = true
                button.heightAnchor.constraint(equalToConstant: 44).isActive = true
                controls.addArrangedSubview(button)
            }
        }

        plantList.axis = .vertical
        plantList.spacing = 12
        plantList.isLayoutMarginsRelativeArrangement = true
        plantList.directionalLayoutMargins = .init(top: 16, leading: 16, bottom: 16, trailing: 16)
        plantList.backgroundColor = .secondarySystemGroupedBackground
        plantList.layer.cornerRadius = 16
        let note = UILabel.text(.footnote, color: .secondaryLabel)
        note.text =
            "Each completed task grows one plant by a stage. Reopening a task takes the garden back one stage."
        let content = UIStackView(arrangedSubviews: [
            count, landscape, controls, progress, steps, plantList, note,
        ])
        content.axis = .vertical
        content.spacing = 14
        content.isLayoutMarginsRelativeArrangement = true
        content.directionalLayoutMargins = .init(top: 8, leading: 20, bottom: 24, trailing: 20)
        scroll.addSubview(content)
        content.pin(to: scroll.contentLayoutGuide)
        content.widthAnchor.constraint(equalTo: scroll.frameLayoutGuide.widthAnchor).isActive = true
        refresh()
    }

    @objc private func back() {
        guard bed > 1 else { return }
        bed -= 1
        refresh()
    }

    @objc private func forward() {
        guard bed < garden.bedCount else { return }
        bed += 1
        refresh()
    }

    private func refresh() {
        previousBedButton.isEnabled = bed > 1
        nextBedButton.isEnabled = bed < garden.bedCount
        heading.text = "Bed \(bed) of \(garden.bedCount)"
        let growth = garden.growth(in: bed)
        steps.text = "\(growth) of \(Garden.stepsPerBed) growth stages"
        progress.progress = Float(growth) / Float(Garden.stepsPerBed)
        let plants = garden.plants(in: bed)
        landscape.show(plants)
        for view in plantList.arrangedSubviews { view.removeFromSuperview() }
        for plant in plants {
            let name = UILabel.text(.body)
            name.text = plant.variety.rawValue
            let stage = UILabel.text(.subheadline, color: .secondaryLabel)
            stage.text = plant.stage.rawValue
            stage.textAlignment = .natural
            let row = UIStackView(arrangedSubviews: [name, UIView(), stage])
            row.spacing = 8
            row.alignment = .center
            row.isAccessibilityElement = true
            row.accessibilityLabel = plant.variety.rawValue
            row.accessibilityValue = plant.stage.rawValue
            plantList.addArrangedSubview(row)
        }
        updateRowLayout()
        if view.window != nil { UIAccessibility.post(notification: .layoutChanged, argument: heading) }
    }

    override func traitCollectionDidChange(_ previousTraitCollection: UITraitCollection?) {
        super.traitCollectionDidChange(previousTraitCollection)
        updateRowLayout()
    }

    private func updateRowLayout() {
        let large = traitCollection.preferredContentSizeCategory.isAccessibilityCategory
        for case let row as UIStackView in plantList.arrangedSubviews {
            row.axis = large ? .vertical : .horizontal
            row.alignment = large ? .leading : .center
            row.arrangedSubviews[1].isHidden = large
            row.spacing = large ? 2 : 8
        }
    }
}
