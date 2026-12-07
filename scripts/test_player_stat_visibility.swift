// Run together with PlayerStatVisibility.swift using the Swift interpreter.
func expect(_ condition: @autoclosure () -> Bool, _ message: String) {
    precondition(condition(), message)
}
let defender: [String: Double?] = ["appearances": 18, "starts": 12, "minutes": 1100, "goals": 2, "assists": 0, "cleanSheets": 6, "clearances": 32, "interceptions": nil]
expect(PlayerStatVisibility.keys(position: "Defenders", metrics: defender) == ["appearances", "starts", "minutes", "cleanSheets", "goals", "clearances"], "Defender contributions")
let keeper: [String: Double?] = ["appearances": 20, "cleanSheets": 7, "goals": 0, "assists": 1, "saves": 40]
expect(PlayerStatVisibility.keys(position: "Goalkeepers", metrics: keeper) == ["appearances", "cleanSheets", "assists"], "Keeper assists are visible; saves remain excluded")
let midfielder: [String: Double?] = ["appearances": 9, "goals": 0, "assists": 3, "chancesCreated": 11, "touches": 0]
expect(PlayerStatVisibility.keys(position: "Midfielders", metrics: midfielder) == ["appearances", "assists", "chancesCreated"], "Midfielder contributions")
expect(PlayerStatVisibility.keys(position: "Forwards", metrics: ["appearances": 3, "goals": 1, "assists": nil]) == ["appearances", "goals"], "Forward scoring")
expect(PlayerStatVisibility.keys(position: "Forwards", metrics: ["appearances": 0, "goals": 0, "minutes": 0]) == ["appearances"], "Verified zero appearances")
expect(PlayerStatVisibility.keys(position: "Defenders", metrics: [:]).isEmpty, "Missing metrics do not become zero")
expect(!PlayerStatVisibility.shows("goals", value: -.infinity), "Invalid infinity")
expect(!PlayerStatVisibility.shows("goals", value: .nan), "Invalid NaN")
expect(!PlayerStatVisibility.shows("goals", value: -1), "Invalid negative")
expect(PlayerStatVisibility.shows("goals", value: 1), "Positive contribution in any position")
print("Player statistic visibility checks passed")
