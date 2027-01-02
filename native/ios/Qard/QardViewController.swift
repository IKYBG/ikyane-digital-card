import AuthenticationServices
import UIKit
import WebKit
import SafariServices

private final class WeakBridgeHandler: NSObject, WKScriptMessageHandlerWithReply {
    weak var owner: QardViewController?
    init(_ owner: QardViewController) { self.owner = owner }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard let owner = owner else { replyHandler(nil, "La fenêtre a été fermée."); return }
        owner.userContentController(controller, didReceive: message, replyHandler: replyHandler)
    }
}

/// One live WebKit tree renders the existing Next app. No native replacement of Qard's UI.
final class QardViewController: UIViewController, WKNavigationDelegate, WKUIDelegate,
                                WKScriptMessageHandlerWithReply, WKDownloadDelegate,
                                ASWebAuthenticationPresentationContextProviding {
    private var signInSession: ASWebAuthenticationSession?
    let configuration = AppConfiguration()
    var initialLink: URL?
    var startsInFriends = false
    private var friendsURL: URL { configuration.origin.appendingPathComponent("dashboard/friends") }
    func openFriends() {
        guard isViewLoaded else { startsInFriends = true; return }
        if webView.url?.path != friendsURL.path { load(friendsURL) }
    }

    private var webView: WKWebView!
    private var recovery: WKWebView!
    private var lastRequest: URLRequest?
    private let selectionFeedback = UISelectionFeedbackGenerator()
    private let softFeedback = UIImpactFeedbackGenerator(style: .soft)
    private let lightFeedback = UIImpactFeedbackGenerator(style: .light)
    private let notificationFeedback = UINotificationFeedbackGenerator()
    private var lastHaptic: TimeInterval = -1
    private var sharing = false
    private var chromeStyle: UIStatusBarStyle = .default
    override var preferredStatusBarStyle: UIStatusBarStyle {
        recovery?.isHidden == false ? .darkContent : chromeStyle
    }
    private var hasLoadedPage = false
    private var recoveryState = "loading"
    private var pendingNotices: [(String, String)] = []
    private var noticeRetryScheduled = false
    private var downloadFiles: [ObjectIdentifier: URL] = [:]
    private let exports = FileManager.default.temporaryDirectory.appendingPathComponent("QardExports", isDirectory: true)

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(white: 250.0 / 255.0, alpha: 1)
        try? FileManager.default.removeItem(at: exports)
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.defaultWebpagePreferences.preferredContentMode = .mobile
        config.allowsInlineMediaPlayback = true
        config.applicationNameForUserAgent = "Qard-iOS/0.2"
        let controller = WKUserContentController()
        controller.addScriptMessageHandler(WeakBridgeHandler(self), contentWorld: .page, name: "qard")
        if let sourceURL = Bundle.main.url(forResource: "bridge", withExtension: "js"),
           let source = try? String(contentsOf: sourceURL, encoding: .utf8),
           let encoded = try? JSONSerialization.data(withJSONObject: [configuration.origin.absoluteString]),
           let json = String(data: encoded, encoding: .utf8) {
            let origin = String(json.dropFirst().dropLast())
            #if QARD_FRIEND_PUSH
            let pushEnabled = "true"
            #else
            let pushEnabled = "false"
            #endif
            let script = source.replacingOccurrences(of: "__QARD_ORIGIN_JSON__", with: origin)
                .replacingOccurrences(of: "__QARD_PUSH_ENABLED__", with: pushEnabled)
            controller.addUserScript(WKUserScript(
                source: script,
                injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        config.userContentController = controller
        webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = view.backgroundColor
        webView.scrollView.backgroundColor = view.backgroundColor
        // Qard handles pull-to-refresh. Never expose the host behind the page.
        webView.scrollView.bounces = false
        webView.scrollView.alwaysBounceVertical = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.keyboardDismissMode = .interactive
        webView.allowsBackForwardNavigationGestures = false // Qard owns horizontal gestures.
        #if DEBUG
        webView.isInspectable = true
        #endif
        install(webView)

        let recoveryConfig = WKWebViewConfiguration()
        recoveryConfig.websiteDataStore = .nonPersistent()
        recovery = WKWebView(frame: .zero, configuration: recoveryConfig)
        recovery.navigationDelegate = self
        recovery.isOpaque = false
        recovery.backgroundColor = view.backgroundColor
        recovery.scrollView.bounces = false
        recovery.scrollView.contentInsetAdjustmentBehavior = .never
        install(recovery)
        if let url = Bundle.main.url(forResource: "Recovery", withExtension: "html") {
            recovery.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
        let start = initialLink.flatMap { configuration.acceptsUniversalLink($0) ? $0 : nil } ?? configuration.origin
        load(startsInFriends ? friendsURL : start)
    }

    private func install(_ child: UIView) {
        child.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(child)
        NSLayoutConstraint.activate([
            // WebKit exposes the physical safe areas through CSS env(). Only
            // controls need insets; the page background fills the entire screen.
            child.topAnchor.constraint(equalTo: view.topAnchor),
            child.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            child.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            child.trailingAnchor.constraint(equalTo: view.trailingAnchor)
        ])
    }

    private func load(_ url: URL) {
        guard configuration.owns(url) else { return }
        let request = URLRequest(url: url, cachePolicy: .useProtocolCachePolicy, timeoutInterval: 25)
        lastRequest = request
        webView.load(request)
    }

    func openUniversalLink(_ url: URL) {
        guard configuration.acceptsUniversalLink(url) else { return }
        loadViewIfNeeded()
        load(url)
    }

    func resume() { view.setNeedsLayout() }

    private func showRecovery(processLost: Bool = false) {
        if processLost { hasLoadedPage = false }
        recoveryState = processLost ? "interrupted" : "error"
        recovery.isHidden = false
        setNeedsStatusBarAppearanceUpdate()
        view.bringSubviewToFront(recovery)
        updateRecovery()
        UIAccessibility.post(notification: .screenChanged, argument: recovery)
    }

    private func updateRecovery() {
        recovery.evaluateJavaScript("document.body.dataset.state = '\(recoveryState)'; document.body.dataset.returnable = '\(hasLoadedPage)'")
    }

    private func notify(_ title: String, _ detail: String) {
        // A download can finish while another sheet is open. Keep its feedback
        // until that sheet closes instead of silently discarding the error.
        pendingNotices.append((title, detail))
        presentNextNotice()
    }

    private func presentNextNotice() {
        guard !pendingNotices.isEmpty else { return }
        guard presentedViewController == nil, view.window != nil else {
            guard !noticeRetryScheduled else { return }
            noticeRetryScheduled = true
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in
                self?.noticeRetryScheduled = false
                self?.presentNextNotice()
            }
            return
        }
        let (title, detail) = pendingNotices.removeFirst()
        let alert = UIAlertController(title: title, message: detail, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Fermer", style: .cancel) { [weak self] _ in
            DispatchQueue.main.async { self?.presentNextNotice() }
        })
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if webView === recovery {
            if url.scheme == "qard-retry" {
                decisionHandler(.cancel)
                recoveryState = "loading"
                updateRecovery()
                if let request = lastRequest { self.webView.load(request) }
                return
            }
            if url.scheme == "qard-dismiss" {
                decisionHandler(.cancel)
                if hasLoadedPage {
                    recovery.isHidden = true
                    setNeedsStatusBarAppearanceUpdate()
                }
                return
            }
            decisionHandler(url.isFileURL ? .allow : .cancel)
            return
        }
        // Never allow third-party documents into the native bridge's WebKit tree.
        if action.targetFrame?.isMainFrame == false {
            decisionHandler(configuration.owns(url) ? .allow : .cancel)
            return
        }
        if action.shouldPerformDownload && configuration.canDownload(url) {
            decisionHandler(.download); return
        }
        if configuration.owns(url) {
            if action.targetFrame == nil {
                decisionHandler(.cancel)
                webView.load(action.request)
            } else {
                if action.request.httpMethod == "GET" { lastRequest = action.request }
                decisionHandler(.allow)
            }
            return
        }
        decisionHandler(.cancel)
        guard action.navigationType == .linkActivated else {
            notify("Connexion interrompue", "Réessayez depuis la page de connexion.")
            return
        }
        openExternal(url)
    }

    private func openExternal(_ url: URL) {
        guard url.user == nil, url.password == nil, let scheme = url.scheme?.lowercased() else { return }
        if scheme == "https" || scheme == "http" {
            guard presentedViewController == nil else { return }
            present(SFSafariViewController(url: url), animated: true)
        } else if ["tel", "mailto", "sms"].contains(scheme) {
            UIApplication.shared.open(url, options: [:]) { [weak self] opened in
                if !opened { self?.notify("Ouverture impossible", "Aucune application disponible pour ce lien sur cet appareil.") }
            }
        } else {
            notify("Lien non pris en charge", "Ouvrez cette carte dans Safari pour utiliser ce lien.")
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        guard webView !== recovery else { decisionHandler(.allow); return }
        if response.isForMainFrame, let http = response.response as? HTTPURLResponse, http.statusCode >= 500 {
            decisionHandler(.cancel)
            showRecovery()
        } else if !response.canShowMIMEType, let url = response.response.url, configuration.canDownload(url) {
            decisionHandler(.download)
        } else { decisionHandler(.allow) }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        if webView === self.webView {
            hasLoadedPage = true
            recovery.isHidden = true
            setNeedsStatusBarAppearanceUpdate()
        }
        else if webView === recovery { updateRecovery() }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        guard webView === self.webView, (error as NSError).code != NSURLErrorCancelled else { return }
        showRecovery()
    }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        guard webView === self.webView, (error as NSError).code != NSURLErrorCancelled else { return }
        showRecovery()
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        if webView === self.webView { showRecovery(processLost: true) }
    }

    // Keep file-input selection in WebKit's system picker, including cancellation.
    // No runOpenPanel override and no photo-library enumeration.
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        guard presentedViewController == nil else { completionHandler(); return }
        let alert = UIAlertController(title: "Qard", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Fermer", style: .default) { _ in completionHandler() })
        present(alert, animated: true)
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        guard presentedViewController == nil else { completionHandler(false); return }
        let alert = UIAlertController(title: "Qard", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Annuler", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "Continuer", style: .default) { _ in completionHandler(true) })
        present(alert, animated: true)
    }

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        view.window ?? ASPresentationAnchor()
    }

    // Only the system session talks to the provider. Redeem the code in the original
    // web view, where Supabase stored its PKCE verifier before opening the sheet.
    private func startSignIn(_ raw: String, reply: @escaping (Any?, String?) -> Void) {
        let callback = "app.myqard.ios://auth/callback"
        guard signInSession == nil, view.window != nil,
              let parts = URLComponents(string: raw), let url = parts.url,
              parts.scheme == "https", parts.host == "akbwhscyavepohrgihir.supabase.co",
              parts.port == nil, parts.user == nil, parts.password == nil, parts.fragment == nil,
              parts.percentEncodedPath == "/auth/v1/authorize", let items = parts.queryItems,
              Set(items.map(\.name)).count == items.count,
              let provider = items.first(where: { $0.name == "provider" })?.value,
              ["apple", "google"].contains(provider),
              items.first(where: { $0.name == "redirect_to" })?.value == callback,
              items.first(where: { $0.name == "code_challenge_method" })?.value?.lowercased() == "s256",
              items.first(where: { $0.name == "code_challenge" })?.value?.count == 43 else {
            reply(nil, "Connexion indisponible."); return
        }
        let session = ASWebAuthenticationSession(url: url, callbackURLScheme: "app.myqard.ios") {
            [weak self] result, error in
            DispatchQueue.main.async {
                guard let self else { reply(nil, "Connexion interrompue."); return }
                self.signInSession = nil
                if (error as? ASWebAuthenticationSessionError)?.code == .canceledLogin {
                    reply("cancelled", nil); return
                }
                guard error == nil, let result,
                      let response = URLComponents(url: result, resolvingAgainstBaseURL: false),
                      response.scheme == "app.myqard.ios", response.host == "auth",
                      response.user == nil, response.password == nil, response.port == nil,
                      response.percentEncodedPath == "/callback",
                      let code = response.queryItems?.first(where: { $0.name == "code" })?.value,
                      !code.isEmpty, code.count <= 1024,
                      var target = URLComponents(url: self.configuration.origin, resolvingAgainstBaseURL: false) else {
                    reply(nil, "Connexion interrompue."); return
                }
                target.path = "/auth/callback"
                target.queryItems = [URLQueryItem(name: "next", value: "/onboarding"),
                                     URLQueryItem(name: "code", value: code)]
                guard let destination = target.url else { reply(nil, "Retour impossible."); return }
                reply("opening", nil)
                self.webView.load(URLRequest(url: destination))
            }
        }
        session.presentationContextProvider = self
        signInSession = session
        if !session.start() {
            signInSession = nil
            reply(nil, "Connexion indisponible.")
        }
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame,
              let source = message.frameInfo.request.url, configuration.owns(source),
              let current = webView.url, configuration.owns(current),
              let body = message.body as? [String: Any] else {
            replyHandler(nil, "Origine ou action non autorisée."); return
        }
        if body["action"] as? String == "signIn", let url = body["url"] as? String,
           ["/login", "/signup"].contains(current.path) {
            startSignIn(url, reply: replyHandler)
            return
        }
        #if QARD_FRIEND_PUSH
        if body["action"] as? String == "friendPush", let ask = body["ask"] as? Bool,
           let app = UIApplication.shared.delegate as? AppDelegate {
            app.friendPush(ask: ask, reply: replyHandler)
            return
        }
        #endif
        if body["action"] as? String == "chrome", let light = body["light"] as? Bool {
            chromeStyle = light ? .lightContent : .darkContent
            let canvas = light ? UIColor(red: 0.13, green: 0.14, blue: 0.16, alpha: 1)
                               : UIColor(white: 250.0 / 255.0, alpha: 1)
            view.backgroundColor = canvas
            webView.backgroundColor = canvas
            webView.scrollView.backgroundColor = canvas
            webView.underPageBackgroundColor = canvas
            setNeedsStatusBarAppearanceUpdate()
            replyHandler(["status": "updated"], nil)
            return
        }
        if body["action"] as? String == "haptic" {
            guard let kind = body["kind"] as? String,
                  ["selection", "soft", "light", "success", "warning", "error"].contains(kind) else {
                replyHandler(nil, "Retour haptique invalide."); return
            }
            let now = ProcessInfo.processInfo.systemUptime
            guard view.window != nil, UIApplication.shared.applicationState == .active,
                  now - lastHaptic >= 0.18 else {
                replyHandler(["status": "ignored"], nil); return
            }
            lastHaptic = now
            let cardGesture = (body["context"] as? String) == "card"
            switch kind {
            case "selection": selectionFeedback.selectionChanged()
            case "soft": softFeedback.impactOccurred(intensity: cardGesture ? 0.60 : 0.50)
            case "light": lightFeedback.impactOccurred(intensity: cardGesture ? 0.65 : 0.55)
            case "success": notificationFeedback.notificationOccurred(.success)
            case "warning": notificationFeedback.notificationOccurred(.warning)
            case "error": notificationFeedback.notificationOccurred(.error)
            default: break
            }
            replyHandler(["status": "played"], nil)
            return
        }
        guard body["action"] as? String == "share" else {
            replyHandler(nil, "Action non autorisée."); return
        }
        guard !sharing, presentedViewController == nil else {
            replyHandler(nil, "Un panneau est déjà ouvert."); return
        }
        do {
            let prepared = try SharePayload(body: body, directory: exports)
            sharing = true
            let sheet = UIActivityViewController(activityItems: prepared.items, applicationActivities: nil)
            if let popover = sheet.popoverPresentationController {
                popover.sourceView = view
                popover.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY - 1, width: 1, height: 1)
            }
            sheet.completionWithItemsHandler = { [weak self] _, completed, _, error in
                self?.sharing = false
                prepared.cleanUp()
                replyHandler(["status": error != nil ? "error" : completed ? "shared" : "cancelled"], nil)
            }
            softFeedback.impactOccurred(intensity: 0.50)
            present(sheet, animated: true)
        } catch { replyHandler(nil, "Contenu de partage invalide ou trop volumineux.") }
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }
    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = self
    }
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse,
                  suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        do {
            guard response.expectedContentLength <= 32 * 1024 * 1024 else {
                completionHandler(nil)
                notify("Fichier trop volumineux", "Cet export dépasse la limite de 32 Mo. Réessayez avec un fichier plus léger.")
                return
            }
            let folder = exports.appendingPathComponent(UUID().uuidString, isDirectory: true)
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            let name = SharePayload.safeName(suggestedFilename)
            let url = folder.appendingPathComponent(name)
            downloadFiles[ObjectIdentifier(download)] = url
            completionHandler(url)
        } catch { completionHandler(nil) }
    }
    func download(_ download: WKDownload, willPerformHTTPRedirection response: HTTPURLResponse,
                  newRequest request: URLRequest, decisionHandler: @escaping (WKDownload.RedirectPolicy) -> Void) {
        decisionHandler(request.url.map { configuration.owns($0) } == true ? .allow : .cancel)
    }
    func downloadDidFinish(_ download: WKDownload) {
        guard let url = downloadFiles.removeValue(forKey: ObjectIdentifier(download)) else { return }
        // Content-Length may be unknown or inaccurate; check the resulting file too.
        guard let size = try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize,
              size <= 32 * 1024 * 1024 else {
            try? FileManager.default.removeItem(at: url.deletingLastPathComponent())
            notify("Export indisponible", "Le fichier est illisible ou dépasse la limite de 32 Mo.")
            return
        }
        guard presentedViewController == nil else {
            try? FileManager.default.removeItem(at: url.deletingLastPathComponent())
            notify("Téléchargement interrompu", "Fermez le panneau ouvert puis réessayez.")
            return
        }
        let picker = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        picker.popoverPresentationController?.sourceView = view
        picker.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY - 1, width: 1, height: 1)
        picker.completionWithItemsHandler = { _, _, _, _ in
            try? FileManager.default.removeItem(at: url.deletingLastPathComponent())
        }
        present(picker, animated: true)
    }
    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        if let url = downloadFiles.removeValue(forKey: ObjectIdentifier(download)) {
            try? FileManager.default.removeItem(at: url.deletingLastPathComponent())
        }
        notify("Téléchargement interrompu", "Le fichier n’a pas été enregistré. Vérifiez votre connexion puis réessayez.")
    }
}
