import UIKit
import Capacitor
import AVFoundation
import WebKit

// DWOrigin begins. The app always starts locally unless two independent
// build settings name exactly the same canonical HTTPS origin.
struct DWOrigin: Equatable {
    let scheme: String
    let host: String
    let port: Int
    static let device = DWOrigin(scheme: "capacitor", host: "localhost", port: 0)

    var address: String {
        let suffix = port == 443 || port == 0 ? "" : ":\(port)"
        return "\(scheme)://\(host)\(suffix)"
    }

    static func resolve(requested: String?, trusted: String?) -> DWOrigin {
        guard let raw = requested, raw == trusted, raw.count <= 270,
              let parts = URLComponents(string: raw), parts.scheme == "https",
              let host = parts.host, host.count <= 253 else { return device }
        let port = parts.port ?? 443
        let candidate = DWOrigin(scheme: "https", host: host, port: port)
        // Reconstruct rather than accepting a parsed URL with hidden paths,
        // escapes, user info, wildcards, queries or fragments.
        guard (1...65535).contains(port), raw == candidate.address else { return device }
        #if DEBUG && targetEnvironment(simulator)
        if host == "127.0.0.1" { return candidate }
        #endif
        let labels = host.split(separator: ".", omittingEmptySubsequences: false)
        guard labels.count >= 2, let tld = labels.last, tld.count >= 2,
              tld != "localhost", tld != "local",
              tld.allSatisfy({ $0.isASCII && $0.isLowercase && $0.isLetter }),
              labels.allSatisfy({ label in
                !label.isEmpty && label.count <= 63 && label.first != "-" && label.last != "-"
                && label.allSatisfy { $0.isASCII && ($0.isLowercase || $0.isNumber || $0 == "-") }
              }) else { return device }
        return candidate
    }

    func matches(scheme: String?, host: String?, port: Int?) -> Bool {
        self.scheme == scheme && self.host == host && self.port == (port ?? (scheme == "https" ? 443 : 0))
    }

    func allows(_ url: URL?) -> Bool {
        guard let url = url, url.user == nil, url.password == nil else { return false }
        return matches(scheme: url.scheme, host: url.host, port: url.port)
    }
}
// DWOrigin ends

final class DWBridgeViewController: CAPBridgeViewController {
    private var deviceOnly = false
    private var origin = DWOrigin.device
    private var policy: DWWebPolicy?

    override func instanceDescriptor() -> InstanceDescriptor {
        let descriptor = super.instanceDescriptor()
        if !deviceOnly {
            let info = Bundle.main.infoDictionary
            origin = DWOrigin.resolve(requested: info?["DWAIConnectedOrigin"] as? String,
                                      trusted: info?["DWAITrustedOrigin"] as? String)
        }
        descriptor.urlHostname = "localhost"
        descriptor.urlScheme = "capacitor"
        descriptor.allowedNavigationHostnames = []
        descriptor.errorPath = nil
        descriptor.appStartPath = nil
        descriptor.allowLinkPreviews = false
        descriptor.serverURL = origin == .device ? nil : origin.address
        return descriptor
    }

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        // Install before loadWebView. Never fall back to the bridge's default
        // grant or its prefix comparison for account hosts.
        guard let web = webView else { return }
        let guardrail = DWWebPolicy(origin, navigation: web.navigationDelegate, ui: web.uiDelegate)
        policy = guardrail
        guardrail.failure = { [weak self] in self?.offerDeviceMode() }
        guardrail.externalLink = { [weak self] url in
            guard let self = self, self.presentedViewController == nil, let host = url.host else { return }
            let prompt = UIAlertController(title: "Open in your browser?", message: host, preferredStyle: .alert)
            prompt.addAction(UIAlertAction(title: "Stay here", style: .cancel))
            prompt.addAction(UIAlertAction(title: "Open link", style: .default) { _ in
                UIApplication.shared.open(url)
            })
            self.present(prompt, animated: true)
        }
        web.navigationDelegate = guardrail
        web.uiDelegate = guardrail
    }

    private func offerDeviceMode() {
        guard origin != .device, presentedViewController == nil, let window = view.window else { return }
        let alert = UIAlertController(title: "Can’t open your account securely",
            message: "Check your connection and try again. Device-only tools keep their data separate.",
            preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Try again", style: .default) { [weak self] _ in
            self?.policy?.prepareRetry()
            self?.loadWebView()
        })
        alert.addAction(UIAlertAction(title: "Use device only", style: .default) { [weak window] _ in
            let guest = DWBridgeViewController()
            guest.deviceOnly = true
            window?.rootViewController = guest
        })
        present(alert, animated: true)
    }
}

// WebKit can issue the redirected request before its navigation delegate
// receives the redirect callback. Probe the document headers first, without
// cookies, credentials, a response cache, or following Location. The server
// must serve the SPA directly at each route for both HEAD and GET.
private final class DWNoRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

// Let Capacitor continue handling its normal lifecycle and native dialogs.
// Both delegates are weak on WKWebView, so the controller retains this proxy.
private final class DWWebPolicy: NSObject, WKUIDelegate, WKNavigationDelegate {
    private let origin: DWOrigin
    private let navigation: WKNavigationDelegate?
    private let ui: WKUIDelegate?
    private var redirected = false
    private var awaitingRoot = true

    func prepareRetry() {
        awaitingRoot = true
        redirected = false
    }
    var failure: (() -> Void)?
    var externalLink: ((URL) -> Void)?

    init(_ origin: DWOrigin, navigation: WKNavigationDelegate?, ui: WKUIDelegate?) {
        self.origin = origin
        self.navigation = navigation
        self.ui = ui
        super.init()
    }

    override func responds(to selector: Selector!) -> Bool {
        super.responds(to: selector) || navigation?.responds(to: selector) == true || ui?.responds(to: selector) == true
    }

    override func forwardingTarget(for selector: Selector!) -> Any? {
        if navigation?.responds(to: selector) == true { return navigation }
        if ui?.responds(to: selector) == true { return ui }
        return super.forwardingTarget(for: selector)
    }

    func webView(_ web: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        // A resource or demo explicitly opened by the user can leave the app
        // through a second, native confirmation. No pop-up gains our bridge.
        if action.navigationType == .linkActivated, action.sourceFrame.isMainFrame,
           action.targetFrame?.isMainFrame != false, !redirected, !web.isLoading,
           matches(action.sourceFrame.securityOrigin), origin.allows(web.url),
           web.window?.isKeyWindow == true, UIApplication.shared.applicationState == .active,
           let url = action.request.url, url.scheme == "https", url.host != nil,
           url.user == nil, url.password == nil, !origin.allows(url) {
            decisionHandler(.cancel)
            externalLink?(url)
            return
        }
        // On cold start WKWebView.load has no source document. Accept only
        // the single native GET of this configuration's root in the top frame.
        // A child frame never gets this exception once the app starts.
        guard action.targetFrame?.isMainFrame == true, let url = action.request.url,
              origin.allows(url) else { decisionHandler(.cancel); return }
        let nativeRoot = awaitingRoot && action.navigationType == .other &&
            action.request.httpMethod == "GET" &&
            (url.absoluteString == origin.address || url.absoluteString == origin.address + "/")
        guard nativeRoot || (action.sourceFrame.isMainFrame && matches(action.sourceFrame.securityOrigin)) else {
            decisionHandler(.cancel)
            return
        }
        awaitingRoot = false
        guard origin != .device else { decisionHandler(.allow); return }
        guard action.request.httpMethod == "GET", !redirected else {
            decisionHandler(.cancel)
            return
        }
        var probe = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 8)
        probe.httpMethod = "HEAD"
        let configuration = URLSessionConfiguration.ephemeral
        configuration.httpCookieStorage = nil
        configuration.httpShouldSetCookies = false
        configuration.urlCache = nil
        configuration.urlCredentialStorage = nil
        let session = URLSession(configuration: configuration, delegate: DWNoRedirect(), delegateQueue: .main)
        session.dataTask(with: probe) { [weak self] _, response, error in
            session.finishTasksAndInvalidate()
            DispatchQueue.main.async {
                guard let self = self, !self.redirected, error == nil,
                      let http = response as? HTTPURLResponse, http.statusCode == 200,
                      http.mimeType == "text/html", self.origin.allows(http.url) else {
                    decisionHandler(.cancel)
                    self?.failure?()
                    return
                }
                decisionHandler(.allow)
            }
        }.resume()
    }

    func webView(_ web: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? { nil }

    func webView(_ web: WKWebView, didStartProvisionalNavigation request: WKNavigation!) {
        redirected = false
        navigation?.webView?(web, didStartProvisionalNavigation: request)
    }

    func webView(_ web: WKWebView, didReceiveServerRedirectForProvisionalNavigation request: WKNavigation!) {
        redirected = true
        web.stopLoading()
        web.setCameraCaptureState(.none, completionHandler: nil)
        web.setMicrophoneCaptureState(.none, completionHandler: nil)
        failure?()
    }

    func webView(_ web: WKWebView, decidePolicyFor response: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        let ok = !redirected && response.isForMainFrame && origin.allows(response.response.url)
        decisionHandler(ok ? .allow : .cancel)
    }

    func webView(_ web: WKWebView, didReceive challenge: URLAuthenticationChallenge,
                 completionHandler: @escaping @MainActor (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
        completionHandler(.performDefaultHandling, nil)
    }

    func webView(_ web: WKWebView, didFailProvisionalNavigation request: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { failure?() }
    }

    private func matches(_ security: WKSecurityOrigin) -> Bool {
        origin.matches(scheme: security.protocol, host: security.host, port: security.port == 0 ? nil : security.port)
    }

    private func permission(_ web: WKWebView, _ caller: WKSecurityOrigin, _ frame: WKFrameInfo) -> WKPermissionDecision {
        guard !redirected, !web.isLoading, frame.isMainFrame, frame.webView === web,
              web.window?.isKeyWindow == true, !web.isHidden, web.alpha > 0,
              UIApplication.shared.applicationState == .active,
              matches(caller), matches(frame.securityOrigin), origin.allows(web.url) else { return .deny }
        return .prompt
    }

    func webView(_ web: WKWebView, requestMediaCapturePermissionFor caller: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
                 decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(permission(web, caller, frame))
    }

    func webView(_ web: WKWebView, requestDeviceOrientationAndMotionPermissionFor caller: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(permission(web, caller, frame))
    }
}

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    // Let WebKit manage the system audio session. Never resume capture
    // implicitly when returning from another app or a phone call.
    private func stopCapture() {
        guard let web = (window?.rootViewController as? CAPBridgeViewController)?.webView else { return }
        web.evaluateJavaScript("window.dispatchEvent(new Event('dwai:interrupt-media'))")
        web.setCameraCaptureState(.none, completionHandler: nil)
        web.setMicrophoneCaptureState(.none, completionHandler: nil)
    }

    @objc private func audioInterrupted(_ note: Notification) {
        guard let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
              AVAudioSession.InterruptionType(rawValue: raw) == .began else { return }
        DispatchQueue.main.async { [weak self] in self?.stopCapture() }
    }

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        NotificationCenter.default.addObserver(self, selector: #selector(audioInterrupted(_:)),
            name: AVAudioSession.interruptionNotification, object: nil)
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        stopCapture()
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        // Called when the app was launched with a url. Feel free to add additional processing here,
        // but if you want the App API to support tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        // Called when the app was launched with an activity, including Universal Links.
        // Feel free to add additional processing here, but if you want the App API to support
        // tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

}
