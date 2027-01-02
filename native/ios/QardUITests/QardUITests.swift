import UIKit
import XCTest

/// Real simulator/device tests; not run on Linux and never marked as passed by JS tests.
final class QardUITests: XCTestCase {
    func testPhoneStaysUprightOnRotation() throws {
        let device = XCUIDevice.shared
        let app = XCUIApplication()
        defer { device.orientation = .portrait }
        device.orientation = .landscapeLeft
        app.launch()
        let window = app.windows.firstMatch
        XCTAssertTrue(window.waitForExistence(timeout: 10))
        for side in [UIDeviceOrientation.landscapeLeft, .portrait, .landscapeRight] {
            device.orientation = side
            let frame = window.frame
            XCTAssertGreaterThan(frame.height, frame.width)
        }
    }

    func testLandingAndLoginAreAccessible() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launch()
        let login = app.webViews.links["Connexion"].firstMatch
        XCTAssertTrue(login.waitForExistence(timeout: 30))
        let screen = app.windows.firstMatch.frame
        let web = app.webViews.firstMatch.frame
        XCTAssertEqual(web.minY, screen.minY, accuracy: 1, "Web background must extend behind the status bar")
        XCTAssertEqual(web.maxY, screen.maxY, accuracy: 1, "Web background must extend behind the home indicator")
        login.tap()
        let email = app.webViews.textFields.firstMatch
        XCTAssertTrue(email.waitForExistence(timeout: 15))
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = "login-ios-real"
        attachment.lifetime = .keepAlways
        add(attachment)
    }
}
