import XCTest

final class PlotmarkUITests: XCTestCase {
    @MainActor
    private func launch(largeText: Bool = false) -> XCUIApplication {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchEnvironment["PLOTMARK_TEST_ID"] = UUID().uuidString
        if largeText {
            app.launchEnvironment["PLOTMARK_TEST_DARK"] = "1"
            app.launchArguments = [
                "-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityXL",
            ]
        }
        app.launch()
        return app
    }

    @MainActor
    private func capture(_ app: XCUIApplication, _ name: String) {
        let image = XCTAttachment(screenshot: app.screenshot())
        image.name = name
        image.lifetime = .keepAlways
        add(image)
    }

    @MainActor
    func testTaskGardenRoundTrip() {
        let app = launch()
        let add = app.buttons["addTask"]
        XCTAssertTrue(add.waitForExistence(timeout: 5))
        add.tap()
        let field = app.textFields["taskTitle"]
        XCTAssertTrue(field.waitForExistence(timeout: 3))
        XCTAssertFalse(app.buttons["saveTask"].isEnabled)
        field.tap()
        field.typeText("Water the basil")
        capture(app, "New task")
        app.buttons["saveTask"].tap()

        let check = app.buttons.matching(identifier: "completion").firstMatch
        XCTAssertTrue(check.waitForExistence(timeout: 5))
        XCTAssertEqual(check.label, "Complete Water the basil")
        capture(app, "Active task")
        check.tap()
        let reopen = app.buttons.matching(NSPredicate(format: "label == %@", "Reopen Water the basil"))
            .firstMatch
        XCTAssertTrue(reopen.waitForExistence(timeout: 5))
        let garden = app.descendants(matching: .any).matching(identifier: "openGarden").firstMatch
        capture(app, "First sprout")
        garden.tap()
        let total = app.staticTexts["gardenTotal"]
        XCTAssertTrue(total.waitForExistence(timeout: 3))
        XCTAssertEqual(total.label, "1 completed task")
        XCTAssertEqual(app.staticTexts["bedGrowth"].label, "1 of 18 growth stages")
        capture(app, "Garden")
        app.navigationBars.buttons.element(boundBy: 0).tap()
        reopen.tap()
        let reset = NSPredicate(format: "value BEGINSWITH %@", "0 completed tasks")
        let restored = expectation(for: reset, evaluatedWith: garden)
        wait(for: [restored], timeout: 5)
        app.terminate()
        app.launch()
        XCTAssertTrue(check.waitForExistence(timeout: 5))
        XCTAssertEqual(check.label, "Complete Water the basil")
    }

    @MainActor
    func testCancelEditPreservesOriginalWithLargeText() {
        let app = launch(largeText: true)
        let add = app.buttons["addTask"]
        XCTAssertTrue(add.waitForExistence(timeout: 5))
        add.tap()
        let field = app.textFields["taskTitle"]
        XCTAssertTrue(field.waitForExistence(timeout: 3))
        field.tap()
        field.typeText("Read")
        app.buttons["saveTask"].tap()
        let edit = app.descendants(matching: .any).matching(identifier: "editTask").firstMatch
        if !edit.waitForExistence(timeout: 2) { app.tables.firstMatch.swipeUp() }
        XCTAssertTrue(edit.waitForExistence(timeout: 5))
        if !edit.isHittable { app.tables.firstMatch.swipeUp() }
        capture(app, "Tasks with large text in dark mode")
        edit.tap()
        XCTAssertTrue(field.waitForExistence(timeout: 3))
        field.tap()
        field.typeText(" more")
        capture(app, "Edit with large text in dark mode")
        app.buttons["Cancel"].tap()
        XCTAssertTrue(edit.waitForExistence(timeout: 3))
        XCTAssertEqual(edit.label, "Edit Read")
        app.tables.firstMatch.swipeDown()
        app.descendants(matching: .any).matching(identifier: "openGarden").firstMatch.tap()
        XCTAssertTrue(app.staticTexts["gardenTotal"].waitForExistence(timeout: 3))
        capture(app, "Garden with large text in dark mode")
    }

    @MainActor
    private func addTask(_ title: String, to app: XCUIApplication) {
        let add = app.buttons["addTask"]
        XCTAssertTrue(add.waitForExistence(timeout: 10))
        add.tap()
        let field = app.textFields["taskTitle"]
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        field.tap()
        field.typeText(title)
        app.buttons["saveTask"].tap()
        XCTAssertTrue(app.buttons["Complete \(title)"].waitForExistence(timeout: 5))
    }

    @MainActor
    private func choose(_ action: String, in app: XCUIApplication) {
        let menu = app.buttons["backups"]
        XCTAssertTrue(menu.waitForExistence(timeout: 10))
        menu.tap()
        let button = app.buttons[action]
        XCTAssertTrue(button.waitForExistence(timeout: 5))
        button.tap()
    }

    @MainActor
    func testRestoreAcrossLaunches() throws {
        #if !targetEnvironment(simulator)
            throw XCTSkip("This test saves a synthetic JSON file in the simulator’s local Files provider.")
        #else
            let app = launch()
            addTask("Water basil", to: app)
            app.buttons["Complete Water basil"].tap()
            XCTAssertTrue(app.buttons["Reopen Water basil"].waitForExistence(timeout: 5))
            addTask("Sow oats", to: app)
            choose("Export Backup", in: app)
            let local = app.navigationBars.staticTexts["On My iPhone"]
            guard local.waitForExistence(timeout: 30) else {
                throw XCTSkip("Export requires Files to open in On My iPhone.")
            }
            // Identify only the new document, even after repeated runs on this simulator.
            let files = app.cells.matching(NSPredicate(format: "label BEGINSWITH %@", "Plotmark-"))
            let existing = Set(files.allElementsBoundByIndex.map(\.identifier))
            app.buttons["Save"].tap()
            let ready = expectation(
                for: NSPredicate(format: "hittable == true"), evaluatedWith: app.buttons["backups"])
            wait(for: [ready], timeout: 45)

            app.terminate()
            app.launchEnvironment["PLOTMARK_TEST_ID"] = UUID().uuidString
            app.launch()
            addTask("Keep me", to: app)

            for action in ["Cancel", "Replace Workspace"] {
                choose("Restore Backup", in: app)
                XCTAssertTrue(local.waitForExistence(timeout: 30))
                XCTAssertTrue(files.firstMatch.waitForExistence(timeout: 10))
                let matches = files.allElementsBoundByIndex.filter { !existing.contains($0.identifier) }
                XCTAssertEqual(matches.count, 1)
                matches[0].tap()
                let preview = app.alerts["Restore backup?"]
                XCTAssertTrue(preview.waitForExistence(timeout: 10))
                let message = preview.staticTexts.matching(
                    NSPredicate(format: "label CONTAINS %@", "1 active · 1 completed")
                ).firstMatch
                XCTAssertTrue(message.label.contains("Bed 1 · Basil · Sprout"))
                XCTAssertTrue(message.label.contains("1 of 18 growth stages"))
                XCTAssertTrue(message.label.contains("replace 1 task"))
                capture(app, "Review before \(action)")
                preview.buttons[action].tap()
                if action == "Cancel" {
                    XCTAssertTrue(app.buttons["Complete Keep me"].waitForExistence(timeout: 5))
                    XCTAssertFalse(app.buttons["Reopen Water basil"].exists)
                    app.terminate()
                    app.launch()
                    XCTAssertTrue(app.buttons["Complete Keep me"].waitForExistence(timeout: 10))
                }
            }

            XCTAssertTrue(app.buttons["Reopen Water basil"].waitForExistence(timeout: 10))
            app.terminate()
            app.launch()
            XCTAssertTrue(app.buttons["Complete Sow oats"].waitForExistence(timeout: 10))
            XCTAssertTrue(app.buttons["Reopen Water basil"].exists)
            XCTAssertFalse(app.buttons["Complete Keep me"].exists)
            app.descendants(matching: .any).matching(identifier: "openGarden").firstMatch.tap()
            XCTAssertTrue(app.staticTexts["bedGrowth"].waitForExistence(timeout: 5))
            XCTAssertEqual(app.staticTexts["bedGrowth"].label, "1 of 18 growth stages")
            capture(app, "Restored garden after relaunch")
        #endif
    }
}
