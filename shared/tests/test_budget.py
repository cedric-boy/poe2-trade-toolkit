import unittest

from poe2_toolkit import (
    DEFAULT_SEARCH_WINDOWS,
    RateLimiter,
    SearchWindow,
    assess_margin,
    assess_margin_against_floor,
    headroom,
    next_search_slot,
    parse_rate_windows,
    passes_margin_gate,
    prune_search_history,
    response_wait_secs,
    to_chaos,
)


class SearchBudgetTest(unittest.TestCase):
    """Fälle aus projects/exilium/tests/snipe-search-budget.test.ts."""

    W = [SearchWindow(2, 10_000), SearchWindow(3, 60_000)]

    def test_free_slot_while_under_every_window(self):
        self.assertEqual(next_search_slot([], 1_000, self.W), 1_000)
        self.assertEqual(next_search_slot([500], 1_000, self.W), 1_000)

    def test_full_short_window_waits_for_oldest_entry(self):
        self.assertEqual(next_search_slot([0, 1_000], 2_000, self.W), 10_000)

    def test_long_window_binds_after_short_clears(self):
        self.assertEqual(next_search_slot([0, 1_000, 20_000], 30_000, self.W), 60_000)

    def test_twenty_tabs_never_exceed_default_policy_windows(self):
        now = 0
        history: list[float] = []
        for _ in range(20):
            now = next_search_slot(history, now, DEFAULT_SEARCH_WINDOWS)
            history = [*prune_search_history(history, now, DEFAULT_SEARCH_WINDOWS), now]
            for window in DEFAULT_SEARCH_WINDOWS:
                recent = [t for t in history if t > now - window.period_ms]
                self.assertLessEqual(len(recent), window.max)

    def test_prune_drops_entries_older_than_longest_window(self):
        kept = prune_search_history([0, 5_000, 50_000], 60_000, self.W)
        self.assertEqual(kept, [5_000, 50_000])


class MarginTest(unittest.TestCase):
    """Fälle aus projects/exilium/tests/snipe-margin.test.ts (in Chaos)."""

    def test_margin_against_reference(self):
        a = assess_margin(30_000, 40_000, reference_name="Mageblood")
        self.assertEqual(a.listed_chaos, 30_000)
        self.assertEqual(a.reference_chaos, 40_000)
        self.assertEqual(a.margin_chaos, 10_000)
        self.assertAlmostEqual(a.margin_pct, 25.0)

    def test_margin_against_search_floor(self):
        a = assess_margin_against_floor(100, 150)
        self.assertEqual(a.reference_chaos, 150)
        self.assertEqual(a.reference_name, "search floor")
        self.assertEqual(a.margin_chaos, 50)
        self.assertAlmostEqual(a.margin_pct, 50 / 150 * 100)

    def test_unknown_values_never_guess(self):
        self.assertIsNone(to_chaos(3, "wisdom", {"chaos": 1}))
        self.assertEqual(to_chaos(2, "divine", {"divine": 200}), 400)
        a = assess_margin_against_floor(None, 150)
        self.assertIsNone(a.listed_chaos)
        self.assertIsNone(a.margin_chaos)
        self.assertIsNone(a.margin_pct)
        self.assertEqual(a.reference_chaos, 150)

    def test_margin_gate(self):
        self.assertEqual(passes_margin_gate(None, None), passes_margin_gate(None, None))
        self.assertTrue(passes_margin_gate(None, None).passed)
        self.assertFalse(passes_margin_gate(None, None).unknown_margin)
        r = passes_margin_gate(None, 20)
        self.assertTrue(r.passed)
        self.assertTrue(r.unknown_margin)
        self.assertTrue(passes_margin_gate(25, 20).passed)
        self.assertFalse(passes_margin_gate(10, 20).passed)
        self.assertFalse(passes_margin_gate(10, 20).unknown_margin)


class RateLimitTest(unittest.TestCase):
    """Fälle aus projects/poe2-oracle/crates/trade-client/src/rate_limit.rs."""

    SEARCH_POLICY = "5:10:60,15:60:300,30:300:1800,600:21600:3600"

    def _headers(self, state: str, family: str = "x-rate-limit-ip"):
        return {family: self.SEARCH_POLICY, f"{family}-state": state}

    def test_parse_windows(self):
        parsed = parse_rate_windows("5:10:60,15:60:300")
        self.assertEqual([(w.hits, w.period_secs, w.restrict_secs) for w in parsed], [(5, 10, 60), (15, 60, 300)])
        self.assertIsNone(parse_rate_windows("5:10"))
        self.assertIsNone(parse_rate_windows("5:10:60:x"))

    def test_comfortably_under_caps_means_no_wait(self):
        self.assertEqual(response_wait_secs(200, self._headers("1:10:0,1:60:0")), 0)

    def test_window_at_cap_waits_out_period(self):
        self.assertEqual(response_wait_secs(200, self._headers("5:10:0,5:60:0")), 10)

    def test_one_short_of_cap_already_waits(self):
        self.assertEqual(response_wait_secs(200, self._headers("4:10:0,4:60:0")), 10)

    def test_active_restriction_is_served_out(self):
        self.assertEqual(response_wait_secs(200, self._headers("1:10:30,1:60:0")), 30)

    def test_refusal_retry_after(self):
        self.assertEqual(response_wait_secs(429, {"retry-after": "259"}), 259)

    def test_every_rule_family_counts(self):
        headers = self._headers("1:10:0,1:60:0")
        headers["x-rate-limit-account"] = self.SEARCH_POLICY
        headers["x-rate-limit-account-state"] = "5:10:0,1:60:0"
        self.assertEqual(response_wait_secs(200, headers), 10)

    def test_limiter_and_refusal_without_retry_after(self):
        limiter = RateLimiter()
        self.assertIsNone(limiter.required_wait(now=100))
        limiter.record_response(200, self._headers("1:10:0,1:60:0"), now=100)
        self.assertIsNone(limiter.required_wait(now=100))
        limiter.record_response(429, {}, now=200)
        self.assertEqual(limiter.required_wait(now=210), 50)
        self.assertEqual(limiter.refused_until, 260)

    def test_hold_until_and_merge(self):
        limiter = RateLimiter()
        limiter.record_response(429, {"retry-after": "100"}, now=0)
        other = RateLimiter()
        other.record_response(429, {"retry-after": "200"}, now=0)
        limiter.merge(other)
        self.assertEqual(limiter.required_wait(now=0), 200)
        limiter.hold_until(250)
        self.assertEqual(limiter.required_wait(now=0), 250)

    def test_malformed_pair_is_skipped(self):
        headers = {"x-rate-limit-ip": "5:10", "x-rate-limit-ip-state": "5:10:0"}
        self.assertIsNone(response_wait_secs(200, headers))

    def test_headroom(self):
        states = [(5, 10, 10), (3, 60, 15)]
        self.assertAlmostEqual(headroom(states, reported_at=0, now=5), 0.5)
        self.assertEqual(headroom(states, reported_at=0, now=70), 1.0)
        self.assertEqual(headroom([], reported_at=0, now=5), 1.0)


if __name__ == "__main__":
    unittest.main()
