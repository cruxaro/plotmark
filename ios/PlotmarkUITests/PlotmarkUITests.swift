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
}
