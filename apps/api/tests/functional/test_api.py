"""Functional tests: each business or security rule exposed by the API, checked by a real HTTP call
(in process) against a fresh database. The engine, already covered by unit tests, is treated here as a black box."""

from datetime import UTC, datetime, timedelta

from sqlalchemy.orm import Session as OrmSession

import generator
from app import db, services
from app.main import app
from engine import rules

PASSWORD = "demo1234"  # password of the test dataset accounts (conftest)

DEFAULT_ID = rules.config_id(rules.DEFAULT_CONFIG)


def run(client, admin, algorithm="gale_shapley", seed=7, config_id=DEFAULT_ID):
    r = client.post(
        "/api/admin/runs", json={"config_id": config_id, "algorithm": algorithm, "seed": seed}, headers=admin
    )
    assert r.status_code == 201, r.text
    return r.json()


def set_deadline(client, admin, when):
    deadline = when.isoformat() if when else None
    r = client.put("/api/admin/settings", json={"wishes_deadline": deadline}, headers=admin)
    assert r.status_code == 200, r.text
    return r.json()


def close_wishes(client, admin):
    """Deadline now: the runs started after this call can be published."""
    return set_deadline(client, admin, datetime.now(UTC))


# ── authentication and access control (OWASP A01, A07) ────────────────────────
def test_health_and_security_headers(client):
    r = client.get("/api/health")
    assert r.json()["status"] == "ok"
    assert r.headers["x-content-type-options"] == "nosniff" and r.headers["x-frame-options"] == "DENY"


def test_login_failure_is_uniform_then_rate_limited(client):
    unknown = client.post("/api/auth/login", json={"email": "nobody@exemple.test", "password": "x"})
    wrong = client.post("/api/auth/login", json={"email": "admin@exemple.test", "password": "x"})
    assert unknown.status_code == wrong.status_code == 401
    assert unknown.json() == wrong.json()  # does not reveal whether the account exists
    codes = [
        client.post("/api/auth/login", json={"email": "admin@exemple.test", "password": "x"}).status_code
        for _ in range(5)
    ]
    assert codes[-1] == 429
    ok = client.post("/api/auth/login", json={"email": "admin@exemple.test", "password": PASSWORD})
    assert ok.status_code == 429  # even the right password is blocked during the window


def test_web_cookie_session_and_logout(client):
    r = client.post("/api/auth/login", json={"email": "etudiant1@exemple.test", "password": PASSWORD})
    assert "httponly" in r.headers["set-cookie"].lower() and "samesite=lax" in r.headers["set-cookie"].lower()
    assert client.get("/api/me").json()["role"] == "student"  # the cookie is enough (web client)
    assert client.post("/api/auth/logout").status_code == 204
    client.cookies.set("session", r.json()["token"])  # token stolen after logout: revoked server-side
    assert client.get("/api/me").status_code == 401


def test_every_route_but_health_and_login_requires_a_session(client):
    for path in (
        "/api/me",
        "/api/universities",
        "/api/me/wishes",
        "/api/me/result",
        "/api/admin/runs",
        "/api/admin/settings",
    ):
        assert client.get(path).status_code == 401, path


def test_roles_are_enforced_server_side(client, admin, student):
    assert client.get("/api/admin/runs", headers=student).status_code == 403
    assert client.post("/api/admin/runs", json={}, headers=student).status_code == 403
    assert client.put("/api/admin/students/attributes", json={}, headers=student).status_code == 403
    assert client.get("/api/me/wishes", headers=admin).status_code == 403


# ── wishes: validation and isolation between students ────────────────────────
def test_wishes_validation(client, student):
    ids = [u["id"] for u in client.get("/api/universities", headers=student).json()]
    for bad in (ids[:4], ids[:4] + ids[:1], ids[:4] + ["NOPE"]):
        assert client.put("/api/me/wishes", json={"wishes": bad}, headers=student).status_code == 422, bad
    wanted = ids[5:10][::-1]
    assert client.put("/api/me/wishes", json={"wishes": wanted}, headers=student).status_code == 200
    assert client.get("/api/me/wishes", headers=student).json()["wishes"] == wanted  # order preserved


def test_a_student_only_touches_their_own_wishes(client, student, login):
    other = login("etudiant2@exemple.test")
    before = client.get("/api/me/wishes", headers=other).json()
    ids = [u["id"] for u in client.get("/api/universities", headers=student).json()]
    client.put("/api/me/wishes", json={"wishes": ids[:5]}, headers=student)
    assert client.get("/api/me/wishes", headers=other).json() == before


# ── wishes deadline: set by the admin, closes the wishes, gates the publication ──
def test_only_the_admin_sets_the_wishes_deadline(client, admin, student):
    assert client.get("/api/admin/settings", headers=admin).json() == {"wishes_deadline": None}
    later = {"wishes_deadline": "2030-01-15T23:00:00+01:00"}
    assert client.put("/api/admin/settings", json=later, headers=student).status_code == 403
    no_zone = client.put("/api/admin/settings", json={"wishes_deadline": "2030-01-15T23:00:00"}, headers=admin)
    assert no_zone.status_code == 422  # a date without time zone means a different instant for each reader
    assert client.put("/api/admin/settings", json=later, headers=admin).status_code == 200
    stored = client.get("/api/admin/settings", headers=admin).json()["wishes_deadline"]
    assert datetime.fromisoformat(stored) == datetime(2030, 1, 15, 22, 0, tzinfo=UTC)


def test_wishes_close_at_the_deadline(client, admin, student):
    wishes = client.get("/api/me/wishes", headers=student).json()
    assert wishes["open"] is True and wishes["deadline"] is None
    set_deadline(client, admin, datetime.now(UTC) + timedelta(days=1))
    assert client.get("/api/me/wishes", headers=student).json()["open"] is True
    assert client.put("/api/me/wishes", json={"wishes": wishes["wishes"]}, headers=student).status_code == 200
    close_wishes(client, admin)
    after = client.get("/api/me/wishes", headers=student).json()
    assert after["open"] is False and after["deadline"] is not None
    put = client.put("/api/me/wishes", json={"wishes": wishes["wishes"]}, headers=student)
    assert put.status_code == 409 and "deadline" in put.json()["detail"]


def test_only_a_run_computed_after_the_deadline_is_published(client, admin, student):
    """The run reads the wishes when it is computed. A wish changed after the run used to be accepted, then ignored
    at publication: the student saw a result explained with their old wishes."""
    early = run(client, admin)
    ids = [u["id"] for u in client.get("/api/universities", headers=student).json()]
    assert client.put("/api/me/wishes", json={"wishes": ids[-5:]}, headers=student).status_code == 200
    still_open = client.post(f"/api/admin/runs/{early['id']}/publish", headers=admin)
    assert still_open.status_code == 409 and "open" in still_open.json()["detail"]
    set_deadline(client, admin, datetime.now(UTC) - timedelta(days=1))  # a past date closes the wishes now
    too_early = client.post(f"/api/admin/runs/{early['id']}/publish", headers=admin)
    assert too_early.status_code == 409 and "before the wishes deadline" in too_early.json()["detail"]
    replayed = client.post(f"/api/admin/runs/{early['id']}/replay", headers=admin).json()["run"]  # old wishes, new date
    assert client.post(f"/api/admin/runs/{replayed['id']}/publish", headers=admin).status_code == 409
    final = run(client, admin)
    assert client.post(f"/api/admin/runs/{final['id']}/publish", headers=admin).status_code == 200
    explained = [e["university"] for e in client.get("/api/me/result", headers=student).json()["explanation"]]
    assert explained == ids[-5:]  # the published result uses the wishes the student sees


# ── versioned configurations ─────────────────────────────────────────────────
def test_config_validation_reports_every_error(client, admin):
    bad = {"criteria": [{"key": "gpaa", "weight": "x", "min": 1, "max": 0}], "eliminatory": [{"key": "gpa", "op": "~"}]}
    r = client.post("/api/admin/configs", json=bad, headers=admin)
    assert r.status_code == 422
    for fragment in ("unknown key 'gpaa'", "weight", "min", "unknown op", "exactly one"):
        assert fragment in r.json()["detail"], fragment


def test_malformed_config_is_rejected_and_never_stored(client, admin):
    """Each of these used to end in a 500, at creation or later at every run on the stored configuration."""
    criteria = rules.DEFAULT_CONFIG["criteria"]
    malformed = (
        {},
        {"criteria": None},
        {"criteria": [1]},
        {"criteria": criteria, "name": ["x"]},
        {"criteria": criteria, "eliminatory": [{"key": "gpa", "op": ">=", "value": "high"}]},
        {"criteria": criteria, "bonuses": [{"key": "gpa", "op": "in", "value": 3, "points": 1}]},
        {"criteria": criteria, "bonuses": [{"key": "english_cefr", "op": "in", "value": ["Z9"], "points": 1}]},
    )
    for bad in malformed:
        r = client.post("/api/admin/configs", json=bad, headers=admin)
        assert r.status_code == 422, (bad, r.text)
    nan = '{"criteria": [{"key": "gpa", "weight": NaN, "min": 0, "max": 4}]}'  # once stored, it broke the list below
    r = client.post("/api/admin/configs", content=nan, headers={**admin, "Content-Type": "application/json"})
    assert r.status_code == 422, r.text
    assert [c["id"] for c in client.get("/api/admin/configs", headers=admin).json()] == [DEFAULT_ID]


def test_config_versions_are_content_addressed(client, admin):
    cfg = {**rules.DEFAULT_CONFIG, "criteria": [{"key": "gpa", "weight": 1, "min": 0, "max": 4}]}
    first = client.post("/api/admin/configs", json=cfg, headers=admin)
    renamed = client.post("/api/admin/configs", json={**cfg, "name": "Another name"}, headers=admin)
    assert (first.status_code, renamed.status_code) == (201, 200)  # renaming does not create a version
    assert first.json()["id"] == renamed.json()["id"] != DEFAULT_ID


# ── student attributes: values of the criteria added by the administration ────
def import_attributes(client, admin, values):
    return client.put("/api/admin/students/attributes", json=values, headers=admin)


def stored_attributes(*student_ids):
    s = next(app.dependency_overrides[db.get_db]())
    return [s.get(db.Student, i).attributes for i in student_ids]


def with_criterion(key):
    """Default rules plus a penalty on `key`: up to 50 points for a value of 20."""
    penalty = {"key": key, "weight": -0.5, "min": 0, "max": 20}
    return {**rules.DEFAULT_CONFIG, "criteria": [*rules.DEFAULT_CONFIG["criteria"], penalty]}


def test_an_imported_attribute_becomes_a_criterion(client, admin):
    before = run(client, admin)
    config = with_criterion("absences")
    assert client.post("/api/admin/configs", json=config, headers=admin).status_code == 422  # no student has it yet
    r = import_attributes(client, admin, {f"S{i:05d}": {"absences": 20 * (i % 2)} for i in range(60)})
    assert (r.status_code, r.json()) == (200, {"updated": 60})
    config_id = client.post("/api/admin/configs", json=config, headers=admin).json()["id"]
    after = run(client, admin, config_id=config_id)
    moved = client.get(f"/api/admin/runs/{before['id']}/compare/{after['id']}", headers=admin).json()["moved"]
    assert moved, "a 50-point penalty on half of the students should change the assignment"


def test_import_changes_only_the_attributes_it_names(client, admin):
    import_attributes(client, admin, {"S00000": {"absences": 2, "campus": "Paris"}, "S00001": {"absences": 5}})
    r = import_attributes(client, admin, {"S00000": {"absences": 3, "personal_project": True}})
    assert r.json() == {"updated": 1}
    assert stored_attributes("S00000", "S00001") == [
        {"absences": 3, "campus": "Paris", "personal_project": True},
        {"absences": 5},
    ]


def test_import_reports_every_error_and_writes_nothing(client, admin):
    bad = """{
        "S00000": {"absences": 2},
        "S99999": {"absences": 2},
        "S00001": {"gpa": 4, "lottery": 0, "absences": null, "campus": ["Paris"]},
        "S00002": {"absences": NaN, "campus": "\\ud800"},
        "S00003": {"absences": 1%s, "\\ud800": 1}
    }""" % ("0" * 400)
    r = client.put("/api/admin/students/attributes", content=bad, headers={**admin, "Content-Type": "application/json"})
    assert r.status_code == 422, r.text
    errors = r.json()["detail"].removeprefix("invalid attributes: ").split("; ")
    assert errors == [
        "'S99999': unknown student",
        "'S00001'.'gpa': reserved name",
        "'S00001'.'lottery': reserved name",  # importing it would let the administration choose who wins a tie
        "'S00001'.'absences': number, text or true/false required",
        "'S00001'.'campus': number, text or true/false required",
        "'S00002'.'absences': finite number or valid text required",
        "'S00002'.'campus': finite number or valid text required",
        "'S00003'.'absences': finite number or valid text required",
        "'S00003'.'\\ud800': finite number or valid text required",
    ]
    assert stored_attributes("S00000") == [{}]


def test_text_attribute_in_a_numeric_rule_is_an_input_error(client, admin):
    """The configuration is valid when created; the text arrives later. It used to be a TypeError, so a 500."""
    import_attributes(client, admin, {"S00000": {"absences": 2}})
    config_id = client.post("/api/admin/configs", json=with_criterion("absences"), headers=admin).json()["id"]
    import_attributes(client, admin, {"S00000": {"absences": "two"}})
    r = client.post("/api/admin/runs", json={"config_id": config_id, "algorithm": "gale_shapley"}, headers=admin)
    assert r.status_code == 422
    assert "'absences'" in r.json()["detail"] and "S00000" in r.json()["detail"]


# ── runs: assignment, publication, explained result ──────────────────────────
def test_result_is_hidden_until_publication(client, admin, student):
    run(client, admin)
    assert client.get("/api/me/result", headers=student).status_code == 404


def test_run_publish_and_explained_result(client, admin, student):
    close_wishes(client, admin)
    gs, boston = run(client, admin), run(client, admin, "boston")
    assert gs["metrics"]["blocking_pairs"] == 0 and gs["metrics"]["violations"] == []
    assert client.post(f"/api/admin/runs/{boston['id']}/publish", headers=admin).status_code == 409
    assert client.post(f"/api/admin/runs/{gs['id']}/publish", headers=admin).status_code == 200

    res = client.get("/api/me/result", headers=student).json()
    wishes = client.get("/api/me/wishes", headers=student).json()["wishes"]
    assert [e["university"] for e in res["explanation"]] == wishes
    statuses = {e["status"] for e in res["explanation"]}
    assert statuses <= {"assigned", "rejected", "ineligible", "not_considered"}
    if res["university_id"]:
        assert res["explanation"][res["rank"] - 1]["status"] == "assigned"
    put = client.put("/api/me/wishes", json={"wishes": wishes}, headers=student)
    assert put.status_code == 409  # wishes closed after publication


def test_replay_is_identical_even_after_data_changed(client, admin, student):
    original = run(client, admin)
    ids = [u["id"] for u in client.get("/api/universities", headers=student).json()]
    client.put("/api/me/wishes", json={"wishes": ids[-5:]}, headers=student)  # the database changes…
    r = client.post(f"/api/admin/runs/{original['id']}/replay", headers=admin).json()
    assert r["identical"] is True and r["run"]["replay_of"] == original["id"]  # …the replay reads the snapshot
    assert r["run"]["input_hash"] == original["input_hash"]


def test_compare_lists_moved_students(client, admin):
    gs, boston = run(client, admin), run(client, admin, "boston")
    r = client.get(f"/api/admin/runs/{gs['id']}/compare/{boston['id']}", headers=admin).json()
    assert r["a"]["algorithm"] == "gale_shapley" and r["b"]["algorithm"] == "boston"
    assert all(m["a"] != m["b"] for m in r["moved"])


def test_run_input_errors(client, admin):
    bad_cfg = client.post("/api/admin/runs", json={"config_id": "nope", "algorithm": "gale_shapley"}, headers=admin)
    bad_algo = client.post("/api/admin/runs", json={"config_id": DEFAULT_ID, "algorithm": "magic"}, headers=admin)
    assert (bad_cfg.status_code, bad_algo.status_code) == (404, 422)


def test_run_seed_must_fit_the_column(client, admin):
    def post(**extra):
        body = {"config_id": DEFAULT_ID, "algorithm": "gale_shapley", **extra}
        return client.post("/api/admin/runs", json=body, headers=admin)

    for bad in (-1, 2147483648):
        r = post(seed=bad)
        assert r.status_code == 422, r.text
        assert any(error["loc"] == ["body", "seed"] for error in r.json()["detail"])
    for ok in (0, 2147483647):
        assert post(seed=ok).status_code == 201
    assert post().status_code == 201  # no seed at all


# ── database → engine contract (the real replay contract, §4) ──────────────────
def test_db_to_engine_mapping_is_lossless():
    """What the engine reads from the database is exactly what the generator produced, bit for bit."""
    from sqlalchemy import create_engine

    engine = create_engine("sqlite://")
    db.Base.metadata.create_all(engine)
    with OrmSession(engine) as s:
        services.seed(s, n_students=60, n_unis=12, password=PASSWORD)
        assert generator.dataset_hash(*services.load_inputs(s)) == generator.dataset_hash(
            *generator.generate("nominal", 60, 12, 42)
        )
