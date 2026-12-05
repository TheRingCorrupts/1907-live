import SwiftUI

enum NewsSymbols {
    static func icon(_ category:String)->String {
        switch category {
        case "All":return "square.grid.2x2"
        case "Football":return "tshirt"
        case "Matchday":return "soccerball"
        case "Transfers":return "arrow.left.arrow.right"
        case "Academy":return "graduationcap"
        case "Women":return "tshirt"
        case "Club":return "shield"
        case "Tickets":return "ticket"
        default:return "newspaper"
        }
    }
}
