import Foundation

// Display policy only. Never change the stored value or infer zero from missing data.
enum PlayerStatVisibility {
    static func shows(_ key: String, value: Double?) -> Bool {
        guard let value, value.isFinite, value >= 0 else { return false }
        // An explicitly verified zero appearances count is meaningful.
        return key == "appearances" || value > 0
    }

    static func keys(position: String?, metrics: [String: Double?]) -> [String] {
        var keys = ["appearances", "starts", "minutes", "averageRating"]
        if position == "Goalkeepers" || position == "Defenders" {
            keys.append("cleanSheets")
        }
        // A scoring contribution is relevant regardless of the player's position.
        keys += ["goals", "assists"]
        if position == "Defenders" { keys += ["clearances", "interceptions"] }
        if position == "Midfielders" { keys += ["chancesCreated", "touches"] }
        return keys.filter { shows($0, value: metrics[$0] ?? nil) }
    }
}
