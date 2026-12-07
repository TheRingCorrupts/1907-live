import Foundation

// Main-actor stores use this to let manual refreshes join an existing
// bounded network operation without starting duplicate requests.
@MainActor
final class RefreshCompletion {
    private var waiters: [CheckedContinuation<Void,Never>] = []
    private var active=false
    func begin() {active=true}
    func wait() async {
        guard active else {return}
        await withCheckedContinuation { continuation in
            if active {waiters.append(continuation)} else {continuation.resume()}
        }
    }
    func finish() {
        active=false
        let pending = waiters
        waiters.removeAll(keepingCapacity:true)
        for waiter in pending { waiter.resume() }
    }
}
