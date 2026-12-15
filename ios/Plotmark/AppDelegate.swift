import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(
        _ scene: UIScene, willConnectTo session: UISceneSession,
        options connectionOptions: UIScene.ConnectionOptions
    ) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        var directory = URL.applicationSupportDirectory
        #if DEBUG
            if let fixture = ProcessInfo.processInfo.environment["PLOTMARK_TEST_ID"],
                let id = UUID(uuidString: fixture)
            {
                directory = URL.temporaryDirectory.appendingPathComponent(id.uuidString)
                if ProcessInfo.processInfo.environment["PLOTMARK_TEST_DARK"] == "1" {
                    window.overrideUserInterfaceStyle = .dark
                }
            }
        #endif
        let store = TaskStore(url: directory.appendingPathComponent("tasks.json"))
        let tasks = TasksViewController(store: store)
        let navigation = UINavigationController(rootViewController: tasks)
        navigation.navigationBar.prefersLargeTitles = true
        window.tintColor = .label
        window.rootViewController = navigation
        window.makeKeyAndVisible()
        self.window = window
    }
}
