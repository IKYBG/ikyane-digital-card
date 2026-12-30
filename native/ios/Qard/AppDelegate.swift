import UIKit
import UserNotifications

@main
final class AppDelegate: UIResponder, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    private var registration: ((Any?, String?) -> Void)?
    private var registrationID: UUID?

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }

    func application(_ application: UIApplication,
                     configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: "Qard", sessionRole: session.role)
        configuration.delegateClass = SceneDelegate.self
        return configuration
    }

    // Only the explicit switch in Amis may request permission. A restoration
    // of an already opted-in login can refresh a token without showing a prompt.
    func friendPush(ask: Bool, reply: @escaping (Any?, String?) -> Void) {
        guard registration == nil else { reply(["status": "unavailable"], nil); return }
        let id = UUID()
        registrationID = id
        registration = reply
        Task { @MainActor in
            let center = UNUserNotificationCenter.current()
            let settings = await center.notificationSettings()
            var allowed = settings.authorizationStatus == .authorized ||
                settings.authorizationStatus == .provisional || settings.authorizationStatus == .ephemeral
            if !allowed && ask && settings.authorizationStatus == .notDetermined {
                do {
                    allowed = try await center.requestAuthorization(options: [.alert, .sound])
                } catch {
                    finish(["status": "unavailable"])
                    return
                }
            }
            guard allowed else { finish(["status": "denied"]); return }
            UIApplication.shared.registerForRemoteNotifications()
            DispatchQueue.main.asyncAfter(deadline: .now() + 12) { [weak self] in
                guard self?.registrationID == id else { return }
                self?.finish(["status": "unavailable"])
            }
        }
    }

    private func finish(_ result: [String: String]) {
        let reply = registration
        registration = nil
        registrationID = nil
        reply?(result, nil)
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken token: Data) {
        finish(["status": "ready", "token": token.map { String(format: "%02x", $0) }.joined()])
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        finish(["status": "unavailable"])
    }

    // In the foreground the dashboard's single, actionable notification wins.
    func userNotificationCenter(_ center: UNUserNotificationCenter,
                                willPresent notification: UNNotification,
                                withCompletionHandler completion: @escaping (UNNotificationPresentationOptions) -> Void) {
        completion([])
    }

    static func opensFriends(_ response: UNNotificationResponse?) -> Bool {
        response?.actionIdentifier == UNNotificationDefaultActionIdentifier &&
            (response?.notification.request.content.userInfo["kind"] as? String) == "friend_invite"
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter,
                                didReceive response: UNNotificationResponse,
                                withCompletionHandler completion: @escaping () -> Void) {
        if Self.opensFriends(response) {
            let scenes = UIApplication.shared.connectedScenes.compactMap { $0.delegate as? SceneDelegate }
            let scene = scenes.first { $0.window?.isKeyWindow == true } ?? scenes.first
            (scene?.window?.rootViewController as? QardViewController)?.openFriends()
        }
        completion()
    }
}
