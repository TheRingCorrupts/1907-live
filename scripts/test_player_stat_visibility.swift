
func expect(_ condition: @autoclosure () -> Bool, _ message: String) {
    precondition(condition(), message)
}
let outfield = ["appearances", "starts", "minutes", "goals", "assists"]
let defence = ["appearances", "starts", "minutes", "cleanSheets", "goals", "assists"]
expect(PlayerStatVisibility.keys(position:"Forwards",metrics:["appearances":3,"goals":1,"assists":nil]) == outfield, "Unknown assists retains its label")
expect(PlayerStatVisibility.keys(position:"Defenders",metrics:["appearances":0,"starts":0,"cleanSheets":0]) == defence, "Verified zeroes remain visible")
expect(PlayerStatVisibility.keys(position:"Goalkeepers",metrics:[:]) == defence, "Unavailable metrics keep their labels")
expect(PlayerStatVisibility.keys(position:"Midfielders",metrics:["goals":0,"assists":0,"touches":20]) == outfield, "Advanced metrics remain excluded")
expect(PlayerStatVisibility.shows("goals",value:0), "Verified zero is valid")
expect(!PlayerStatVisibility.shows("goals",value:nil), "Unknown is not zero")
expect(!PlayerStatVisibility.shows("goals",value: -.infinity), "Invalid infinity")
expect(!PlayerStatVisibility.shows("goals",value: .nan), "Invalid NaN")
expect(!PlayerStatVisibility.shows("goals",value: -1), "Invalid negative")
print("Player statistic visibility checks passed")
