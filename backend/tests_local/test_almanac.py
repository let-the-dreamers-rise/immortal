from datetime import datetime

from almanac import CLASSICS, SHICHEN, SOLAR_TERMS, almanac, classic_for, shichen, solar_term


def test_twenty_four_terms_in_calendar_order():
    assert len(SOLAR_TERMS) == 24
    dates = [(m, d) for m, d, *_ in SOLAR_TERMS]
    assert dates == sorted(dates)


def test_known_terms():
    assert solar_term(datetime(2026, 10, 31))["hanzi"] == "霜降"
    assert solar_term(datetime(2026, 12, 22))["hanzi"] == "冬至"
    assert solar_term(datetime(2026, 1, 3))["hanzi"] == "冬至"  # carries over the new year
    assert solar_term(datetime(2026, 2, 4))["hanzi"] == "立春"
    assert solar_term(datetime(2026, 12, 30))["next"]["hanzi"] == "小寒"


def test_double_hours():
    assert shichen(datetime(2026, 1, 1, 23, 30))["hanzi"] == "子時"
    assert shichen(datetime(2026, 1, 1, 0, 30))["hanzi"] == "子時"
    assert shichen(datetime(2026, 1, 1, 1, 0))["hanzi"] == "丑時"
    assert shichen(datetime(2026, 1, 1, 12, 0))["hanzi"] == "午時"
    assert shichen(datetime(2026, 1, 1, 22, 59))["hanzi"] == "亥時"
    assert shichen(datetime(2026, 1, 1, 0, 0))["hours"] == "23:00–01:00"
    assert len(SHICHEN) == 12


def test_every_hour_has_a_double_hour():
    seen = {shichen(datetime(2026, 1, 1, h))["hanzi"] for h in range(24)}
    assert len(seen) == 12


def test_classic_changes_daily_and_cycles():
    days = [classic_for(datetime(2026, 1, d))["zh"] for d in range(1, len(CLASSICS) + 1)]
    assert len(set(days)) == len(CLASSICS)


def test_today_carries_the_almanac(client, user):
    d = client.get("/api/today", headers=user["headers"]).json()
    assert set(d["almanac"]) == {"solar_term", "shichen", "classic"}
    assert d["almanac"]["solar_term"] == almanac(datetime.fromisoformat(d["date"]))["solar_term"]
    assert d["almanac"]["shichen"]["hanzi"][0] in {s[0] for s in SHICHEN}
