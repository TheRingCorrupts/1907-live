"""Regression test for the production Swift headline classifier."""
import pathlib, subprocess, tempfile
root = pathlib.Path(__file__).resolve().parents[1]
src = (root / "iOS/Live1907/ComoNewsStore.swift").read_text()
classifier = src[src.index("enum NewsCategory {"):src.index("struct ComoNewsSource:")]
localization=(root/"iOS/Live1907/InterfaceLanguage.swift").read_text()
app=(root/"iOS/Live1907/Live1907App.swift").read_text()
words=app[app.index("struct Words {"):app.index("enum Official {")]
cases = r'''
precondition(NewsCategory.classify("Ludi parla del futuro", publisherCategory:"Calciomercato") == "Transfers")
precondition(NewsCategory.classify("Varela nel mirino del Como") == "Transfers")
precondition(NewsCategory.classify("Il Como cerca una punta", url:URL(string:"https://www.tuttocalciocomo.it/mercato/articolo")) == "Transfers")
precondition(NewsCategory.classify("Monza: divieto di vendita nel settore ospiti") == "Tickets")
precondition(NewsCategory.classify("SEMM CUMASCH – CHRISTMAS PACK ‘26") == "Tickets")
precondition(NewsCategory.classify("SEMM CUMASCH - AUTUMN PACK 2026") == "Tickets")
precondition(NewsCategory.classify("Priority sale", publisherCategory:"Tickets") == "Tickets")
precondition(NewsCategory.classify("Christmas shirt launch") != "Tickets")
precondition(NewsCategory.classify("Primavera supera il Milan") == "Academy")
precondition(NewsCategory.classify("Como 1907 Femminile in campo") == "Women")
precondition(NewsCategory.classify("Progetto Sinigaglia: nuova concessione") == "Club")
precondition(NewsCategory.classify("Fàbregas presenta il derby") == "Matchday")
precondition(NewsCategory.classify("Como, nuovi talenti del vivaio") == "Academy")
precondition(NewsCategory.classify("Varela nel gelo di Monza, alla vigilia del match col Como") == "Matchday")
precondition(NewsCategory.classify("Como: le probabili formazioni") == "Matchday")
precondition(NewsCategory.label("Football",language:"fr") == "Équipe première")
precondition(NewsCategory.label("Transfers",language:"es") == "Fichajes")
precondition(NewsCategory.label("Tickets",language:"de") == "Tickets")
precondition(NewsCategory.label("Women",language:"id") == "Putri")
print("News classifier regression tests passed")
'''
with tempfile.TemporaryDirectory() as tmp:
    p = pathlib.Path(tmp) / "classifier.swift"
    p.write_text("import Foundation\n" + localization + words + classifier + cases)
    subprocess.run(["swift",str(p)],check=True)
