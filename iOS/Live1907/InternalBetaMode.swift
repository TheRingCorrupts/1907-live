enum InternalBeta {
    #if INTERNAL_BETA
    static let enabled = true
    #else
    static let enabled = false
    #endif
}
