import Foundation

struct AppConfiguration {
    let origin: URL

    init(origin: URL) { self.origin = origin }

    init(bundle: Bundle = .main) {
        let configured = bundle.object(forInfoDictionaryKey: "QardOrigin") as? String ?? ""
        guard let url = URL(string: configured), url.host != nil,
              url.user == nil, url.password == nil, url.query == nil, url.fragment == nil,
              url.path.isEmpty || url.path == "/" else {
            preconditionFailure("QardOrigin doit être une origine HTTPS sans chemin.")
        }
        #if DEBUG
        let local = ["localhost", "127.0.0.1"].contains(url.host ?? "")
        precondition(url.scheme == "https" || (local && url.scheme == "http"))
        #else
        precondition(url.scheme == "https")
        #endif
        var normalized = URLComponents(url: url, resolvingAgainstBaseURL: false)!
        normalized.path = ""
        origin = normalized.url!
    }

    // Exact origin comparison: no suffix matching or wildcard subdomains.
    func owns(_ url: URL) -> Bool {
        url.scheme == origin.scheme && url.host == origin.host &&
        (url.port ?? (url.scheme == "https" ? 443 : 80)) ==
        (origin.port ?? (origin.scheme == "https" ? 443 : 80)) &&
        url.user == nil && url.password == nil
    }

    func acceptsUniversalLink(_ url: URL) -> Bool {
        owns(url) && (url.path.hasPrefix("/u/") || url.path == "/auth/callback")
    }

    func canDownload(_ url: URL) -> Bool {
        if owns(url) { return true }
        if url.scheme == "blob", let nested = URL(string: String(url.absoluteString.dropFirst(5))) {
            return owns(nested)
        }
        return false
    }
}
