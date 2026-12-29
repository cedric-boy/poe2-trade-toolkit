import unittest

from poe2_toolkit import (
    SeenSet,
    account_base,
    compute_stats,
    currency_caps,
    evaluate_listing,
    in_price_band,
    is_underpriced,
    normalize_currency,
    score_mods,
)


class AppelloRulesTest(unittest.TestCase):
    def test_price_cap_per_currency(self):
        rules = {"maxPrice": {"chaos": 100, "divine": 2}, "excludeAccounts": []}
        ok, reason = evaluate_listing(
            {"price": {"amount": 99, "currency": "chaos"}, "account": {"name": "Foo#1"}},
            rules=rules,
        )
        self.assertTrue(ok, reason)
        ok, reason = evaluate_listing(
            {"price": {"amount": 101, "currency": "chaos"}, "account": {"name": "Foo#1"}},
            rules=rules,
        )
        self.assertFalse(ok)
        self.assertIn(">", reason)

    def test_currency_not_allowed_and_excluded_account(self):
        rules = {"maxPrice": {"divine": 5}, "excludeAccounts": ["bar"]}
        ok, reason = evaluate_listing(
            {"price": {"amount": 1, "currency": "exalted"}, "account": {"name": "Foo#1"}},
            rules=rules,
        )
        self.assertFalse(ok)
        self.assertIn("not allowed", reason)
        ok, reason = evaluate_listing(
            {"price": {"amount": 1, "currency": "divine"}, "account": {"name": "Bar#9999"}},
            rules=rules,
        )
        self.assertFalse(ok)
        self.assertIn("excluded account", reason)

    def test_helpers(self):
        self.assertEqual(currency_caps({"maxPrice": {"Chaos": "5", "x": -1}}), {"chaos": 5.0})
        self.assertEqual(account_base("Foo#1234"), "foo")
        self.assertEqual(normalize_currency("Divine Orb"), "divine")
        self.assertEqual(normalize_currency(" EXALTED "), "exalted")


class ScalpelStatsTest(unittest.TestCase):
    SAMPLES = [10, 11, 12, 13, 14, 15, 16, 17, 18, 100]

    def test_median_mad_percentile(self):
        stats = compute_stats(self.SAMPLES)
        self.assertIsNotNone(stats)
        assert stats is not None
        self.assertEqual(stats.count, 10)
        self.assertEqual(stats.median, 14.5)
        self.assertLess(stats.percentile, stats.median)
        self.assertEqual(stats.mad, 2.5)

    def test_underpriced_multiplier_and_min_samples(self):
        stats = compute_stats(self.SAMPLES)
        assert stats is not None
        flagged, reasons, vs = is_underpriced(4, stats, multiplier=0.6, min_samples=8)
        self.assertTrue(flagged)
        self.assertIn("multiplier", reasons)
        self.assertAlmostEqual(vs, 4 / 14.5, places=5)
        flagged, _, _ = is_underpriced(14.5, stats, multiplier=0.6, min_samples=8)
        self.assertFalse(flagged)
        flagged, _, _ = is_underpriced(4, stats, multiplier=0.6, min_samples=11)
        self.assertFalse(flagged)

    def test_price_band(self):
        self.assertTrue(in_price_band(5, min_price_divine=1, max_price_divine=10))
        self.assertFalse(in_price_band(0.5, min_price_divine=1))
        self.assertFalse(in_price_band(11, max_price_divine=10))
        self.assertTrue(in_price_band(None, min_price_divine=None, max_price_divine=None))

    def test_mod_scoring(self):
        result = score_mods(
            ["+80 to maximum Life", "12% increased Rarity of Items found"],
            [
                {"text": "maximum life", "weight": 2, "required": True},
                {"text": "spell damage", "weight": 2},
            ],
        )
        self.assertEqual(result["score"], 2)
        self.assertEqual(result["max_score"], 4)
        self.assertFalse(result["missing_required"])
        result = score_mods(["+80 to maximum Life"], [{"text": "spell damage", "weight": 3, "required": True}])
        self.assertTrue(result["missing_required"])


class SeenSetTest(unittest.TestCase):
    def test_bounded_and_dedupe(self):
        seen = SeenSet(max_size=3)
        self.assertEqual(seen.filter_new(["a", "b", "a", "c"]), ["a", "b", "c"])
        self.assertEqual(seen.filter_new(["d"]), ["d"])  # "a" fällt raus
        self.assertEqual(len(seen), 3)
        self.assertIn("b", seen)
        self.assertNotIn("a", seen)


if __name__ == "__main__":
    unittest.main()
