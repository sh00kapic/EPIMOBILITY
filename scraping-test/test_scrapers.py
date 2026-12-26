"""Offline checks for pagination, photo review, attribution and downloads."""

import re
from unittest.mock import Mock

import pytest
import requests
from discover import suggestions
from download import download, gallery
from main import HERE, get, rankings, write_csv
from photos import collect, read_entries


def response(payload):
    return Mock(status_code=200, json=Mock(return_value=payload))


def page(index, *nodes):
    return response({"current_page": index, "total_record": 3, "score_nodes": nodes})


@pytest.fixture
def session(monkeypatch):
    monkeypatch.setattr("time.sleep", lambda seconds: None)
    return Mock(headers={})


def university(nid):
    return {
        "nid": nid,
        "title": f"University {nid}",
        "path": f"/universities/example-{nid}",
        "rank_display": "=3",
        "country": "Japan",
        "city": " Tokyo ",
        "overall_score": "99",
    }


def test_rankings_skip_placeholders_and_preserve_ids(session):
    session.get.side_effect = [page(0, university("1"), {}), page(1, university("2"))]
    first, second = rankings(session)
    assert first["NID"] == "1" and second["NID"] == "2" and second["City"] == "Tokyo"
    assert first["Source"] == "https://www.topuniversities.com/universities/example-1"
    assert session.get.call_args.kwargs["params"]["page"] == 1


@pytest.mark.parametrize("last", [page(1), page(0, university("2")), page(1, university("1")), requests.Timeout()])
def test_failed_ranking_keeps_existing_export(session, tmp_path, last):
    session.get.side_effect = [page(0, university("1"), {}), last]
    output = tmp_path / "ranking.csv"
    output.write_text("previous export")
    with pytest.raises((ValueError, requests.Timeout)):
        write_csv(output, ["Rank", "Title", "Country", "City", "Overall Score", "NID", "Source"], rankings(session))
    assert output.read_text() == "previous export"


def test_suggestions_require_exact_qs_profile():
    school = {
        "NID": "1",
        "Title": "University",
        "Country": "Japan",
        "Source": "https://www.topuniversities.com/universities/demo",
    }
    result = {
        "slug": {"value": "demo"},
        "item": {"value": "https://www.wikidata.org/entity/Q42"},
        "image": {"value": "https://commons.wikimedia.org/wiki/Special:FilePath/Main%20hall.jpg"},
    }
    unrelated = {**result, "slug": {"value": "demo-2"}}
    (suggestion,) = suggestions({"1": school}, [unrelated, result])
    assert suggestion["wikidata_id"] == "Q42" and suggestion["file"] == "Main hall.jpg"


def test_reviewed_campuses_have_distinct_ids_and_images():
    entries = read_entries(HERE / "campuses.csv")
    assert len({row["wikidata_id"] for row in entries.values()}) == len(entries)
    files = set()
    for row in entries.values():
        assert re.fullmatch("Q[0-9]+", row["wikidata_id"])
        if row["file"]:
            assert row["file"].lower().endswith((".jpg", ".jpeg")) and row["license"]
            assert row["file"] not in files
            files.add(row["file"])
    assert files


def test_commons_to_gallery(session, tmp_path):
    schools = {n: {"NID": n, "Title": "A & B", "Country": "Japan", "Rank": "1"} for n in "1234"}
    choices = {
        n: {"wikidata_id": "Q" + n, "file": n + ".jpg", "license": "CC BY 4.0", "credit_override": ""} for n in "123"
    }
    meta = {
        "Artist": {"value": "<a>Sam &amp; Lee</a>"},
        "LicenseShortName": {"value": "CC BY 4.0"},
        "LicenseUrl": {"value": "https://creativecommons.org/licenses/by/4.0/"},
    }
    item = {
        "mime": "image/jpeg",
        "sha1": "a" * 40,
        "descriptionurl": "https://commons.wikimedia.org/wiki/File:1.jpg",
        "url": "https://upload.wikimedia.org/wikipedia/commons/1.jpg",
        "width": 640,
        "height": 480,
        "extmetadata": meta,
    }
    changed = {**item, "extmetadata": {**meta, "LicenseShortName": {"value": "All rights reserved"}}}
    session.get.return_value = response(
        {
            "query": {
                "pages": [
                    {"title": "File:1.jpg", "imageinfo": [item]},
                    {"title": "File:2.jpg", "imageinfo": [changed]},
                    {"title": "File:3.jpg"},
                ]
            }
        }
    )
    photos, missing = collect(session, schools, choices)
    (photo,) = photos
    assert photo["author"] == "Sam & Lee" and photo["NID"] == "1"
    assert [row["NID"] for row in missing] == ["2", "3", "4"]
    session.get.return_value = Mock(
        status_code=200, headers={"Content-Type": "image/jpeg"}, content=b"\xff\xd8\xfftest\xff\xd9"
    )
    gallery(session, schools, {"1": photo}, tmp_path)
    session.get.reset_mock()
    gallery(session, schools, {"1": photo}, tmp_path)
    session.get.assert_not_called()
    page_text = (tmp_path / "index.html").read_text()
    assert "Sam &amp; Lee" in page_text and "A &amp; B" in page_text and photo["source_url"] in page_text


def test_invalid_downloads_leave_no_file(session, tmp_path):
    row = {
        "NID": "1",
        "path": "1-" + "b" * 40 + ".jpg",
        "url": "https://upload.wikimedia.org.example.org/wikipedia/commons/1.jpg",
    }
    with pytest.raises(ValueError):
        download(session, row, tmp_path)
    session.get.assert_not_called()
    row["url"] = "https://upload.wikimedia.org/wikipedia/commons/1.jpg"
    session.get.return_value = Mock(status_code=200, headers={"Content-Type": "image/jpeg"}, content=b"<html>")
    with pytest.raises(ValueError):
        download(session, row, tmp_path)
    assert not list(tmp_path.iterdir())


def test_retry_rate_limit(session):
    session.get.side_effect = [Mock(status_code=429, headers={"Retry-After": "1"}), response({})]
    assert get(session, "https://commons.wikimedia.org").status_code == 200
    assert session.get.call_count == 2
