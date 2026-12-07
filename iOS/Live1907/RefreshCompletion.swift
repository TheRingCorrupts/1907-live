import Foundation

// Main-actor stores use this to let manual refreshes join an existing
// bounded network operation without starting duplicate requests.
@MainActor
final class RefreshCompletion {
    private var waiters: [CheckedContinuation<Void,Never>] = []
    func wait() async {
        await withCheckedContinuation { waiters.append($0) }
    }
    func finish() {
        let pending = waiters
        waiters.removeAll(keepingCapacity:true)
        for waiter in pending { waiter.resume() }
    }
}
