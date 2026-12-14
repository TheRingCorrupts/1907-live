import SwiftUI

enum InternalBeta {
    #if INTERNAL_BETA
    static let enabled = true
    #else
    static let enabled = false
    #endif
}

// This restriction is compiled into the internal build, not a remote toggle.
struct InternalBetaNotice: ViewModifier {
    @ViewBuilder func body(content: Content) -> some View {
        if InternalBeta.enabled {
            content.safeAreaInset(edge: .top, spacing: 0) {
                Text("INTERNAL BETA · OFFLINE SAMPLE DATA")
                    .font(.caption2.weight(.bold))
                    .foregroundStyle(.white)
                    .padding(.vertical, 7)
                    .frame(maxWidth: .infinity)
                    .background(Color(red: 0.15, green: 0.24, blue: 0.36))
                    .accessibilityLabel("Internal beta. Offline sample data. Not real football results.")
            }
            .environment(\.openURL, OpenURLAction { _ in .discarded })
        } else {
            content
        }
    }
}

struct InternalBetaPrivacy: View {
    var body: some View {
        List {
            Section("Internal testing") {
                Text("This build uses invented football fixtures, players and original sample news. Live provider calls, image downloads, translation requests and app links are disabled.")
                Text("Language and appearance preferences are stored locally. The app does not intentionally send them to the developer. Apple separately handles TestFlight installation, diagnostic and feedback services.")
                Text("This is not the public app's final privacy notice. Do not enter personal information in sample content.")
                Text("Privacy contact: privacy@1907plus.com")
            }
        }.navigationTitle("Beta privacy")
    }
}
