import XCTest
@testable import Qard

final class QardTests: XCTestCase {
    let config = AppConfiguration(origin: URL(string: "https://myqard.vercel.app")!)

    func testOriginBoundary() {
        XCTAssertTrue(config.owns(URL(string: "https://myqard.vercel.app/dashboard")!))
        XCTAssertTrue(config.owns(URL(string: "https://myqard.vercel.app:443/u/alice")!))
        for value in ["https://myqard.vercel.app.evil.test", "http://myqard.vercel.app", "https://myqard.vercel.app:444", "https://user@myqard.vercel.app"] {
            XCTAssertFalse(config.owns(URL(string: value)!))
        }
    }

    func testUniversalLinksKeepPublicURLsAndExcludeDestructiveRoutes() {
        XCTAssertTrue(config.acceptsUniversalLink(URL(string: "https://myqard.vercel.app/u/alice")!))
        XCTAssertTrue(config.acceptsUniversalLink(URL(string: "https://myqard.vercel.app/auth/callback?code=example")!))
        XCTAssertFalse(config.acceptsUniversalLink(URL(string: "https://myqard.vercel.app/auth/signout")!))
        XCTAssertFalse(config.acceptsUniversalLink(URL(string: "https://other.example/u/alice")!))
    }

    func testBlobDownloadsRemainSameOrigin() {
        XCTAssertTrue(config.canDownload(URL(string: "blob:https://myqard.vercel.app/id")!))
        XCTAssertFalse(config.canDownload(URL(string: "blob:https://evil.test/id")!))
        XCTAssertFalse(config.canDownload(URL(string: "file:///etc/passwd")!))
    }

    func testSharedFilesCannotEscapeTemporaryDirectory() throws {
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: directory) }
        let payload = try SharePayload(body: ["files": [["name": "../../private.json", "type": "application/json", "data": Data("{}".utf8).base64EncodedString()]]], directory: directory)
        let file = try XCTUnwrap(payload.items.first as? URL)
        XCTAssertTrue(file.path.hasPrefix(directory.path + "/"))
        XCTAssertTrue(FileManager.default.fileExists(atPath: file.path))
        payload.cleanUp()
        XCTAssertFalse(FileManager.default.fileExists(atPath: file.path))
    }

    func testUnsupportedShareCannotInvokeOtherSchemes() {
        XCTAssertThrowsError(try SharePayload(body: ["url": "javascript:alert(1)"], directory: FileManager.default.temporaryDirectory))
        XCTAssertThrowsError(try SharePayload(body: ["files": [["type": "text/html", "name": "page.html", "data": "AA=="]]], directory: FileManager.default.temporaryDirectory))
    }
}
