enum InternalBeta {
    #if INTERNAL_BETA
    static let enabled = true
    #else
    static let enabled = false
    #endif
}

// Candidate-only restrictions; regular SideStore and sample builds remain unchanged.
enum ExternalBeta {
    #if EXTERNAL_BETA
    static let enabled = true
    #else
    static let enabled = false
    #endif
}
