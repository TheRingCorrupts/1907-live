from pathlib import Path
import re, unittest
ROOT=Path(__file__).resolve().parents[1]
IOS=ROOT/"iOS/Live1907"
class Coverage(unittest.TestCase):
    def test_literal_ui_keys_are_covered(self):
        catalog=(IOS/"InterfaceLanguage.swift").read_text()
        keys=set(re.findall(r'^        "([^"]+)": \[',catalog,re.M))
        used=set()
        for path in IOS.glob("*.swift"):
            used.update(re.findall(r'Words\.get\("([^"]+)"\s*,\s*"',path.read_text()))
        self.assertEqual(used-keys,set())
    def test_translation_targets_and_sources(self):
        source=(IOS/"NewsTranslation.swift").read_text()
        self.assertIn("InterfaceLanguage.codes.contains(target)",source)
        self.assertIn('source:"en"',source)
        self.assertIn('source:"it"',source)
        self.assertNotIn('["en","it"].contains(target)',source)
    def test_device_default_and_safe_download(self):
        app=(IOS/"Live1907App.swift").read_text()
        catalog=(IOS/"InterfaceLanguage.swift").read_text()
        source=(IOS/"NewsTranslation.swift").read_text()
        self.assertIn("Locale.preferredLanguages",catalog)
        self.assertIn('UserDefaults.standard.register(defaults:["language":InterfaceLanguage.deviceDefault])',app)
        self.assertIn('if codes.contains(normalized)',catalog)
        self.assertIn('guard canTranslate(a) else{continue}',source)
        self.assertIn('!InternalBeta.enabled && !ExternalBeta.enabled',source)
        self.assertIn("session.prepareTranslation()",source)
        self.assertIn("availability == .installed",source)
        self.assertIn("store.languagesPrepared()",source)
        self.assertIn("No eligible articles currently need translation.",source)
        self.assertIn("Language pack installed",source)
        self.assertIn("NewsTranslationStore.canTranslate(article)",source)
        self.assertIn("article.summary ??",source)
        self.assertIn("article.credit ??",source)
        self.assertIn("Translate 1907 Plus editorial news",source)
        self.assertIn("retryEligibleTranslations()",source)
        self.assertIn("failed.append(text)",source)
        self.assertIn("for text in failed",source)
        self.assertIn("guard !Task.isCancelled,store.enabled else{return}",source)
        self.assertIn("Retry editorial translations",catalog)
        self.assertIn("Open Home or News to translate eligible articles.",catalog)
        self.assertIn("if InternalBeta.enabled || ExternalBeta.enabled { content }",source)
    def test_settings_menu_explicit_contrast(self):
        source=(IOS/"Live1907App.swift").read_text().split("struct SettingsMenu<",1)[1]
        self.assertIn("scheme == .dark ? nightAccent : blue",source)
if __name__=="__main__":
    unittest.main()
