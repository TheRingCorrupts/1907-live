import Foundation

// Photos link to the club's official player profiles; Giacinti uses the signing announcement.
// Images are not bundled; club rights remain with their owners.
enum WomenRoster {
    static let source = URL(string: "https://comofootball.com/squadra-femminile/")!
    static let players: [Player] = [
        Player(number: 2, name: "Francesca Durante", position: "Goalkeepers", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/player-cards-storage/players/1786101670392_1786099387371-Progetto_senza_titolo_1.jpg"), profile: nil),
        Player(number: 22, name: "Emma Guidi", position: "Goalkeepers", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/wp-content/uploads/2025/02/Emma-Guidi-2no-logo-min.png"), profile: nil),
        Player(number: 30, name: "Margot Shore", position: "Goalkeepers", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/player-cards-storage/players/1786101680423_1786099414892-Progetto_senza_titolo_2.jpg"), profile: nil),
        Player(number: 16, name: "Eseosa Aigbogun", position: "Defenders", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/player-cards-storage/players/1786101689425_1786099659152-Progetto_senza_titolo_3.jpg"), profile: nil),
        Player(number: 20, name: "Aurora De Rita", position: "Defenders", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/player-cards-storage/players/1786101699617_1786099830400-Progetto_senza_titolo_4.jpg"), profile: nil),
        Player(number: 14, name: "Carmen Menayo", position: "Defenders", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/player-cards-storage/players/1786101709144_1786100019006-Progetto_senza_titolo_5.jpg"), profile: nil),
        Player(number: 13, name: "Osinachi Ohale", position: "Defenders", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/player-cards-storage/players/1791800646941_1791800516537-Progetto_senza_titolo_1.jpg"), profile: nil),
        Player(number: 23, name: "Elena Pisani", position: "Defenders", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/wp-content/uploads/2025/08/Elena-Pisani.jpg"), profile: nil),
        Player(number: 24, name: "Francesca Pittaccio", position: "Defenders", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/wp-content/uploads/2025/08/Francesca-Pittaccio.jpg"), profile: nil),
        Player(number: 5, name: "Sofie Svava", position: "Defenders", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/player-cards-storage/players/1786101720382_1786100180547-Progetto_senza_titolo_6.jpg"), profile: nil),
        Player(number: 3, name: "Federica Veritti", position: "Defenders", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/wp-content/uploads/2025/08/Federica-Veritti.jpg"), profile: nil),
        Player(number: 21, name: "Sofia Colombo", position: "Midfielders", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/wp-content/uploads/2025/08/Sofia-Colombo.jpg"), profile: nil),
        Player(number: 17, name: "Dominika Conc", position: "Midfielders", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/wp-content/uploads/2025/08/Dominika-Conc.jpg"), profile: nil),
        Player(number: 6, name: "Louise Eriksen", position: "Midfielders", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/wp-content/uploads/2025/08/Louise-Eriksen.jpg"), profile: nil),
        Player(number: 28, name: "Silvana Flores", position: "Midfielders", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/player-cards-storage/players/1791800767980_1791800635692-Progetto_senza_titolo_2.jpg"), profile: nil),
        Player(number: 8, name: "Freja Siri", position: "Midfielders", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/player-cards-storage/players/1786101734014_1786100454490-Progetto_senza_titolo_7.jpg"), profile: nil),
        Player(number: 26, name: "Martyna Wiankowska", position: "Midfielders", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/player-cards-storage/players/1786101745083_1786100657223-Progetto_senza_titolo_8.jpg"), profile: nil),
        Player(number: 10, name: "Riola Xhemaili", position: "Midfielders", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/player-cards-storage/players/1786101757314_1786100908544-Progetto_senza_titolo_9.jpg"), profile: nil),
        Player(number: 4, name: "Agnese Bonfantini", position: "Forwards", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/player-cards-storage/players/1786101771302_1786101124088-Progetto_senza_titolo_10.jpg"), profile: nil),
        Player(number: 87, name: "Veronica Boquete", position: "Forwards", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/wp-content/uploads/2025/08/Veronica-Boquete.jpg"), profile: nil),
        Player(number: 9, name: "Elisa Del Estal", position: "Forwards", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/wp-content/uploads/2025/08/Elisa-De-Lestal.jpg"), profile: nil),
        Player(number: 19, name: "Valentina Giacinti", position: "Forwards", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/wp-content/uploads/2026/01/web-23-1-1.jpg"), profile: nil),
        Player(number: 7, name: "Emilie Haavi", position: "Forwards", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/player-cards-storage/players/1786101780558_1786101365169-Progetto_senza_titolo_11.jpg"), profile: nil),
        Player(number: 11, name: "Giuseppina Moraca", position: "Forwards", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/wp-content/uploads/2025/08/Giuseppina-Moraca.jpg"), profile: nil),
        Player(number: 18, name: "Roberta Picchi", position: "Forwards", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/wp-content/uploads/2025/08/Roberta-Picchi.jpg"), profile: nil),
        Player(number: 33, name: "Tessa Wullaert", position: "Forwards", photoURL: URL(string: "https://d251ktlxwvtnkw.cloudfront.net/player-cards-storage/players/1786101793975_1786101465656-Progetto_senza_titolo_12.jpg"), profile: nil)
    ]
}
