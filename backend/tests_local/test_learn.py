"""Every Dao practice teaches something, and every linked term resolves."""

from learn_content import GLOSSARY, LEARN
from seed_data import PRACTICES

DAO = [p for p in PRACTICES if p.get("tradition") == "dao"]
TERM_IDS = {g["term_id"] for g in GLOSSARY}


def test_every_dao_practice_has_a_learn_section():
    missing = [p["practice_id"] for p in DAO if "learn" not in p]
    assert not missing, missing


def test_no_learn_section_for_a_practice_that_does_not_exist():
    ids = {p["practice_id"] for p in DAO}
    assert set(LEARN) <= ids, set(LEARN) - ids


def test_learn_sections_are_complete():
    for pid, learn in LEARN.items():
        assert learn["hanzi"] and learn["pinyin"] and learn["meaning"], pid
        assert len(learn["story"]) >= 2, pid
        assert learn["notice"]["first_week"] and learn["notice"]["first_month"], pid
        assert learn["mistakes"], pid
        if learn["classic"]:
            assert {"zh", "en", "source"} <= set(learn["classic"]), pid


def test_every_linked_term_is_in_the_glossary():
    for pid, learn in LEARN.items():
        unknown = set(learn["terms"]) - TERM_IDS
        assert not unknown, (pid, unknown)


def test_glossary_endpoint(client):
    r = client.get("/api/glossary")
    assert r.status_code == 200
    assert {g["term_id"] for g in r.json()["glossary"]} == TERM_IDS


def test_practice_returns_its_learn_section(client):
    learn = client.get("/api/practices/wu-qin-xi").json()["practice"]["learn"]
    assert learn["hanzi"] == "五禽戲"
    assert "Hua Tuo" in learn["classic"]["source"]
