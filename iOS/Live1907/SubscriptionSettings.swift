import SwiftUI
struct SubscriptionSettingsLink:View {
    @AppStorage("mySubscriptions") private var saved=""
    @AppStorage("language") private var lang="en"
    static let services=["DAZN","Prime Video","Sky","NOW","Paramount+","Disney+","TNT Sports","Canal+","SuperSport","ESPN","STARZPLAY","Stan Sport","Max","Viaplay","beIN","New World TV","SPOTV","Peacock","OneSoccer","beIN SPORTS CONNECT","Prime Video (beIN add-on)","Fetch TV","CBS Sports","Rai / RaiPlay"]
    var body:some View {
        NavigationLink(Words.get("My subscriptions","I miei abbonamenti",lang)) {
            List {
                Section {
                    ForEach(Self.services,id:\.self){name in
                        Toggle(name,isOn:Binding(get:{saved.split(separator:"|").contains(Substring(name))},set:{on in
                            var set=Set(saved.split(separator:"|").map(String.init))
                            if on{set.insert(name)}else{set.remove(name)}
                            saved=set.sorted().joined(separator:"|")
                        }))
                    }
                } footer:{Text(Words.get("Saved on this device only. Subscription packages and match availability vary.","Salvati solo su questo dispositivo. Pacchetti e disponibilità possono variare.",lang))}
            }.navigationTitle(Words.get("My subscriptions","I miei abbonamenti",lang))
        }
    }
}
