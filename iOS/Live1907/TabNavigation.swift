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
    let onTap: (Int) -> Void
    func makeCoordinator() -> Coordinator { Coordinator(onTap) }
    func makeUIViewController(context: Context) -> Probe {
        let probe = Probe()
        probe.coordinator = context.coordinator
        return probe
    }
    func updateUIViewController(_ controller: Probe, context: Context) {
        context.coordinator.onTap = onTap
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
        weak var controller: UITabBarController?
        private var gesture: UITapGestureRecognizer?
        private var selectedAtTouch: Int?
        init(_ onTap: @escaping (Int)->Void) { self.onTap = onTap }
        func attach(_ tab: UITabBarController) {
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
