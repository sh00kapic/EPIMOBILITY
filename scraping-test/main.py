#!/usr/bin/env python3
"""Collect the QS regional rankings; the Asia one is used by the campus photo scraper."""

import csv
import time
from pathlib import Path

import requests

HERE = Path(__file__).resolve().parent
QS = "https://www.topuniversities.com"
COLUMNS = ["Rank", "Title", "Country", "City", "Overall Score", "NID", "Source"]
# (page slug, QS ranking nid)
RANKINGS = [
    ("asia-university-rankings", "4085811"),
    ("europe-university-rankings", "4104407"),
    ("sub-saharan-africa-university-rankings", "4104268"),
    ("latin-america-caribbean-overall", "4167865"),
    ("arab-region-university-rankings", "4169418"),
]


def get(session, url, **params):
    for attempt in range(3):
        response = session.get(url, params=params, timeout=60, allow_redirects=False)
        if response.status_code != 429 or attempt == 2:
            break
        time.sleep(int(response.headers.get("Retry-After", 30)))
    response.raise_for_status()
    if response.status_code != 200:
        raise ValueError(f"Unexpected HTTP {response.status_code} from {url}")
    return response


def write_csv(path, columns, rows):
    # A failed request or incomplete page must not replace the previous export.
    temp = path.with_suffix(".csv.part")
    try:
        with temp.open("w", encoding="utf-8", newline="") as stream:
            writer = csv.DictWriter(stream, fieldnames=columns, lineterminator="\n")
            writer.writeheader()
            writer.writerows(rows)
        temp.replace(path)
    finally:
        temp.unlink(missing_ok=True)


def rankings(session, slug, ranking_nid):
    session.headers.update(
        {
            "User-Agent": (
                "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36"
            ),
            "Accept": "*/*",
            "X-Requested-With": "XMLHttpRequest",
            "Referer": f"{QS}/{slug}?tab=indicators&sort_by=rank&order_by=asc",
            "sec-ch-ua": '"Chromium";v="152", "Not?A_Brand";v="24", "Google Chrome";v="152"',
            "sec-ch-ua-mobile": "?0",
            "sec-ch-ua-platform": '"Linux"',
        }
    )
    params = {
        "nid": ranking_nid,
        "page": 0,
        "items_per_page": 100,
        "tab": "indicators",
        "region": "",
        "countries": "",
        "cities": "",
        "search": "",
        "star": "",
        "sort_by": "rank",
        "order_by": "asc",
        "program_type": "",
        "scholarship": "",
        "fee": "",
        "english_score": "",
        "academic_score": "",
        "mix_student": "",
        "loggedincache": "",
        "study_level": "",
        "subjects": "",
    }

    total = None
    page = 0
    count = 0
    seen = set()
    while total is None or count < total:
        params["page"] = page
        data = get(session, QS + "/rankings/endpoint", **params).json()
        if total is None:
            total = int(data["total_record"])
        nodes = data["score_nodes"]
        count += len(nodes)
        if not nodes or int(data["current_page"]) != page or int(data["total_record"]) != total or count > total:
            raise ValueError(f"Inconsistent QS data for {slug} on page {page}")
        for node in nodes:
            nid = str(node.get("nid") or "")
            if not nid and not node.get("title"):
                continue  # QS includes anonymous, rank-only placeholders.
            if not nid.isascii() or not nid.isdigit() or nid in seen or not node.get("title"):
                raise ValueError(f"Invalid or duplicate QS entry for {slug} on page {page}: {nid!r}")
            seen.add(nid)
            path = node["path"]
            if not path.startswith("/universities/"):
                raise ValueError(f"Unexpected QS profile path for {nid}")
            yield {
                "Rank": node["rank_display"],
                "Title": node["title"].strip(),
                "Country": node["country"],
                "City": (node["city"] or "").strip(),
                "Overall Score": node["overall_score"],
                "NID": nid,
                "Source": QS + path,
            }
        page += 1
        if count < total:
            time.sleep(0.5)
    if not seen:
        raise ValueError(f"No identifiable universities in the QS response for {slug}")
    print(f"{slug}: {len(seen)} universities, {total - len(seen)} unnamed rows skipped.")


if __name__ == "__main__":
    with requests.Session() as session:
        for slug, ranking_nid in RANKINGS:
            path = HERE / f"{slug.replace('-', '_')}.csv"
            write_csv(path, COLUMNS, rankings(session, slug, ranking_nid))
