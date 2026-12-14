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
