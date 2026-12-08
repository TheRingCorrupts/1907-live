import Foundation

// Keep a consistent core-stat set. Zero is a known value; nil is unavailable.
enum PlayerStatVisibility {
    static func shows(_ key: String, value: Double?) -> Bool {
        guard let value, value.isFinite, value >= 0 else { return false }
        return true
    }

    static func keys(position: String?, metrics: [String: Double?]) -> [String] {
        var keys = ["appearances", "starts", "minutes"]
        if position == "Goalkeepers" || position == "Defenders" {
            keys.append("cleanSheets")
        }
        keys += ["goals", "assists"]
        return keys
    }
}
