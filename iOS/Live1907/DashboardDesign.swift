import SwiftUI

// Explicit foreground/background pairs, not a single opacity applied to both themes.
struct DashboardPalette {
    let surface:Color
    let accent:Color
    let footer:Color
    static func make(_ scheme:ColorScheme, light:UInt32, dark:UInt32, lightInk:UInt32, darkInk:UInt32, lightFooter:UInt32, darkFooter:UInt32)->Self {
        let d=scheme == .dark
        return Self(surface:Heritage.rgb(d ? dark:light),accent:Heritage.rgb(d ? darkInk:lightInk),footer:Heritage.rgb(d ? darkFooter:lightFooter))
    }
    static func outcome(_ result:String?,_ scheme:ColorScheme)->Self {
        switch result {
        case "W":return make(scheme,light:0x9DE3B5,dark:0x1D3026,lightInk:0x075C30,darkInk:0x65DC99,lightFooter:0x7BD39B,darkFooter:0x243D30)
        case "L":return make(scheme,light:0xFFB8C4,dark:0x2D2024,lightInk:0x98132D,darkInk:0xFF8796,lightFooter:0xFFA0B1,darkFooter:0x39272E)
        default:return make(scheme,light:0xD2D5DD,dark:0x29292D,lightInk:0x454955,darkInk:0xC5C5CB,lightFooter:0xBEC3CE,darkFooter:0x35353A)
        }
    }
    static func zone(_ zone:FootballZone?,_ scheme:ColorScheme)->Self {
        switch zone {
        case .champions,.womenChampions:return make(scheme,light:0x8DBDFF,dark:0x192A46,lightInk:0x123F91,darkInk:0x83AFFF,lightFooter:0x78AFF8,darkFooter:0x233653)
        case .europa:return make(scheme,light:0xFFC574,dark:0x30251C,lightInk:0x783900,darkInk:0xFFB15B,lightFooter:0xFFB44F,darkFooter:0x3D2D1D)
        case .conference,.roundOf16:return make(scheme,light:0x85DDB9,dark:0x1C3028,lightInk:0x075C39,darkInk:0x65D9A4,lightFooter:0x70D0A7,darkFooter:0x254033)
        case .relegation,.eliminated:return outcome("L",scheme)
        case .playoff:return make(scheme,light:0xD3BFFF,dark:0x302543,lightInk:0x4C278C,darkInk:0xC4A0FF,lightFooter:0xC8ABFC,darkFooter:0x3D3051)
        case nil:return outcome(nil,scheme)
        }
    }
    // Small local team palette. Unknown opponents use a neutral fallback.
    static func team(_ name:String,_ scheme:ColorScheme)->Color {
        let key=name.lowercased()
        let dark=scheme == .dark
        if key.contains("como") {return Heritage.rgb(dark ? 0x153864:0x8DBDFF)}
        if key.contains("betis") || key.contains("sassuolo") {return Heritage.rgb(dark ? 0x164631:0x9BD6B4)}
        if key.contains("monza") || key.contains("milan") || key.contains("torino") || key.contains("manchester united") {return Heritage.rgb(dark ? 0x47252D:0xF5A7B5)}
        if key.contains("napoli") || key.contains("lazio") || key.contains("atalanta") || key.contains("inter") {return Heritage.rgb(dark ? 0x1C3555:0x9BC8F6)}
        if key.contains("roma") {return Heritage.rgb(dark ? 0x47262A:0xF3BA8F)}
        return Heritage.rgb(dark ? 0x303034:0xD5D9E1)
    }
}
struct MatchAtmosphere:View {
    let home:String
    let away:String
    @Environment(\.colorScheme) private var scheme
    var body:some View {
        LinearGradient(colors:[DashboardPalette.team(home,scheme),Heritage.rgb(scheme == .dark ? 0x222629:0xDFE9ED),DashboardPalette.team(away,scheme)],startPoint:.leading,endPoint:.trailing)
            .overlay {
                Canvas { context,size in
                    for i in 0..<4 {
                        var p=Path()
                        let x=size.width * 0.63 + CGFloat(i)*34
                        p.move(to:CGPoint(x:x,y:0))
                        p.addLine(to:CGPoint(x:x-size.height*0.45,y:size.height))
                        context.stroke(p,with:.color(Heritage.controlText(scheme).opacity(0.055)),lineWidth:12)
                    }
                }.accessibilityHidden(true).allowsHitTesting(false)
            }
    }
}
struct DashboardPressStyle:ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    func makeBody(configuration:Configuration)->some View {
        configuration.label
            .opacity(configuration.isPressed ? 0.88:1)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.985:1)
            .animation(reduceMotion ? nil : .easeOut(duration:0.14),value:configuration.isPressed)
    }
}
