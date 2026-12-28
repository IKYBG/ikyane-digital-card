import Foundation

struct SharePayload {
    enum Failure: Error { case invalid }
    let items: [Any]
    private let folder: URL

    static func safeName(_ input: String) -> String {
        let name = URL(fileURLWithPath: input).lastPathComponent
            .components(separatedBy: .controlCharacters).joined()
        return name.isEmpty || name == "." || name == ".." ? "qard-export" : String(name.prefix(120))
    }

    init(body: [String: Any], directory: URL) throws {
        let target = directory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        var result: [Any] = []
        let types = Set(["image/png", "image/jpeg", "application/pdf", "application/json", "text/vcard"])
        if let text = body["text"] as? String, !text.isEmpty {
            guard text.count <= 4000 else { throw Failure.invalid }
            result.append(text)
        }
        if let raw = body["url"] as? String {
            guard raw.count <= 8192, let url = URL(string: raw),
                  url.scheme == "https", url.host != nil, url.user == nil, url.password == nil else {
                throw Failure.invalid
            }
            result.append(url)
        }
        let files = body["files"] as? [[String: Any]] ?? []
        guard files.count <= 3 else { throw Failure.invalid }
        var decoded: [(String, Data)] = []
        var total = 0
        for file in files {
            guard let mime = file["type"] as? String, types.contains(mime),
                  let raw = file["data"] as? String, raw.utf8.count <= 12 * 1024 * 1024,
                  let data = Data(base64Encoded: raw), let name = file["name"] as? String else { throw Failure.invalid }
            total += data.count
            guard total <= 8 * 1024 * 1024 else { throw Failure.invalid }
            decoded.append((Self.safeName(name), data))
        }
        if result.isEmpty && decoded.isEmpty, let title = body["title"] as? String, !title.isEmpty {
            guard title.count <= 256 else { throw Failure.invalid }
            result.append(title)
        }
        guard !result.isEmpty || !decoded.isEmpty else { throw Failure.invalid }
        do {
            if !decoded.isEmpty { try FileManager.default.createDirectory(at: target, withIntermediateDirectories: true) }
            for (index, file) in decoded.enumerated() {
                let url = target.appendingPathComponent("\(index)-\(file.0)")
                try file.1.write(to: url, options: [.atomic, .completeFileProtection])
                result.append(url)
            }
        } catch { try? FileManager.default.removeItem(at: target); throw error }
        folder = target
        items = result
    }

    func cleanUp() { try? FileManager.default.removeItem(at: folder) }
}
