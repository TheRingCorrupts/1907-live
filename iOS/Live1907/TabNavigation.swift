import SwiftUI
import UIKit

private struct TabScrollEventKey: EnvironmentKey {
    static let defaultValue = 0
}
extension EnvironmentValues {
    var tabScrollEvent: Int {
        get { self[TabScrollEventKey.self] }
        set { self[TabScrollEventKey.self] = newValue }
    }
}

// Keep the system tab bar. Observe its taps without replacing the controller delegate.
struct NativeTabTapObserver: UIViewControllerRepresentable {
    let scheme: ColorScheme
    let onTap: (Int) -> Void
    func makeCoordinator() -> Coordinator { Coordinator(onTap) }
    func makeUIViewController(context: Context) -> Probe {
        let probe = Probe()
        probe.coordinator = context.coordinator
        context.coordinator.scheme = scheme
        return probe
    }
    func updateUIViewController(_ controller: Probe, context: Context) {
        context.coordinator.onTap = onTap
        context.coordinator.scheme = scheme
        controller.install()
    }
    static func dismantleUIViewController(_ controller: Probe, coordinator: Coordinator) { coordinator.detach() }
    final class Probe: UIViewController {
        weak var coordinator: Coordinator?
        override func viewDidAppear(_ animated: Bool) { super.viewDidAppear(animated); install() }
        override func didMove(toParent parent: UIViewController?) { super.didMove(toParent:parent); install() }
        func install() {
            DispatchQueue.main.async { [weak self] in
                guard let self, let coordinator = self.coordinator else { return }
                if let tab = self.tabBarController { coordinator.attach(tab); return }
                func locate(_ vc: UIViewController?) -> UITabBarController? {
                    guard let vc else { return nil }
                    if let tab = vc as? UITabBarController { return tab }
                    for child in vc.children { if let tab = locate(child) { return tab } }
                    return nil
                }
                if let tab = locate(self.viewIfLoaded?.window?.rootViewController) { coordinator.attach(tab) }
            }
        }
    }
    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        var onTap: (Int) -> Void
        var scheme: ColorScheme = .light
        weak var controller: UITabBarController?
        private var gesture: UITapGestureRecognizer?
        private var selectedAtTouch: Int?
        init(_ onTap: @escaping (Int)->Void) { self.onTap = onTap }
        func attach(_ tab: UITabBarController) {
            NativeTabPalette.apply(to: tab.tabBar, scheme: scheme)
            if controller === tab, gesture != nil { return }
            detach()
            controller = tab
            let tap = UITapGestureRecognizer(target:self,action:#selector(tapped))
            tap.cancelsTouchesInView = false
            tap.delegate = self
            tab.tabBar.addGestureRecognizer(tap)
            gesture = tap
        }
        func detach() {
            if let gesture { gesture.view?.removeGestureRecognizer(gesture) }
            gesture = nil
            controller = nil
        }
        @objc private func tapped() {
            DispatchQueue.main.async { [weak self] in
                guard let self, let controller = self.controller else { return }
                if self.selectedAtTouch == controller.selectedIndex {self.onTap(controller.selectedIndex)}
                NativeTabPalette.apply(to: controller.tabBar, scheme: self.scheme)
                self.selectedAtTouch=nil
            }
        }
        func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer, shouldReceive touch: UITouch) -> Bool {
            selectedAtTouch=controller?.selectedIndex
            return true
        }
        func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith otherGestureRecognizer: UIGestureRecognizer) -> Bool { true }
    }
}

 
// SwiftUI's toolbarColorScheme can override the native selected-tab tint.
// Set the actual tab bar's icon AND title appearance, including compact/iPad layouts.
enum NativeTabPalette {
    static func appearance(selected: UIColor, inactive: UIColor, background: UIColor, border: UIColor) -> UITabBarAppearance {
        let appearance = UITabBarAppearance()
        appearance.configureWithOpaqueBackground()
        appearance.backgroundColor = background
        appearance.shadowColor = border
        for item in [appearance.stackedLayoutAppearance, appearance.inlineLayoutAppearance, appearance.compactInlineLayoutAppearance] {
            item.selected.iconColor = selected
            item.selected.titleTextAttributes = [.foregroundColor: selected]
            item.normal.iconColor = inactive
            item.normal.titleTextAttributes = [.foregroundColor: inactive]
        }
        return appearance
    }
    static func installDefaults() {
        let selected = UIColor { traits in UIColor(Heritage.controlText(traits.userInterfaceStyle == .dark ? .dark : .light)) }
        let inactive = UIColor { traits in UIColor(Heritage.muted(traits.userInterfaceStyle == .dark ? .dark : .light)) }
        let background = UIColor { traits in UIColor(traits.userInterfaceStyle == .dark ? Heritage.charcoalSurface : Heritage.paperSurface) }
        let border = UIColor { traits in UIColor(Heritage.border(traits.userInterfaceStyle == .dark ? .dark : .light)) }
        let bar = UITabBar.appearance()
        bar.tintColor = selected
        bar.unselectedItemTintColor = inactive
        let config = appearance(selected: selected, inactive: inactive, background: background, border: border)
        bar.standardAppearance = config
        bar.scrollEdgeAppearance = config
    }
    static func apply(to bar: UITabBar, scheme: ColorScheme) {
        let selected = UIColor(Heritage.controlText(scheme))
        let inactive = UIColor(Heritage.muted(scheme))
        let background = UIColor(scheme == .dark ? Heritage.charcoalSurface : Heritage.paperSurface)
        let border = UIColor(Heritage.border(scheme))
        bar.tintColor = selected
        bar.unselectedItemTintColor = inactive
        let current = bar.standardAppearance
        if current.stackedLayoutAppearance.selected.iconColor == selected,
           current.stackedLayoutAppearance.selected.titleTextAttributes[.foregroundColor] as? UIColor == selected,
           current.backgroundColor == background,
           bar.scrollEdgeAppearance?.stackedLayoutAppearance.selected.iconColor == selected { return }
        let config = appearance(selected: selected, inactive: inactive, background: background, border: border)
        bar.standardAppearance = config
        bar.scrollEdgeAppearance = config
    }
}
