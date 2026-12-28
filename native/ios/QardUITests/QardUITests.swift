import XCTest

/// Real simulator/device tests; not run on Linux and never marked as passed by JS tests.
final class QardUITests: XCTestCase {
    func testLandingAndLoginAreAccessible() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launch()
        let login = app.webViews.links["Connexion"].firstMatch
        XCTAssertTrue(login.waitForExistence(timeout: 30))
        login.tap()
        let email = app.webViews.textFields.firstMatch
        XCTAssertTrue(email.waitForExistence(timeout: 15))
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = "login-ios-real"
        attachment.lifetime = .keepAlways
        add(attachment)
    }
}
