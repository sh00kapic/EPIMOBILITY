"""Resolve reviewed campus photos against live Wikimedia Commons metadata."""

import csv
import re
import time
from html import unescape
from itertools import batched
from urllib.parse import urlsplit

import requests
from main import HERE, RANKINGS, USER_AGENT, get, write_csv

DATA = HERE.parent / "data"
FOLDER = "destinations/qs-asia"
PHOTOS = DATA / "photos.csv"
COLUMNS = [
    "NID",
    "wikidata_id",
    "path",
    "url",
    "source_url",
    "author",
    "license",
    "license_url",
    "alt",
    "width",
    "height",
]


def read_entries(path):
    entries = {}
    with path.open(encoding="utf-8", newline="") as stream:
        for row in csv.DictReader(stream):
            nid = row["NID"]
            if not re.fullmatch(r"[0-9]+", nid) or nid in entries:
                raise ValueError(f"Invalid or duplicate QS ID in {path.name}: {nid!r}")
            entries[nid] = row
    if not entries:
        raise ValueError(f"Empty input: {path.name}")
    return entries


def image_info(session, files):
    data = get(
        session,
        "https://commons.wikimedia.org/w/api.php",
        action="query",
        format="json",
        formatversion=2,
        prop="imageinfo",
        titles="|".join("File:" + file for file in files),
        iiprop="url|extmetadata|size|mime|sha1",
        iiurlwidth=960,
        iiextmetadatafilter="Artist|Attribution|LicenseShortName|LicenseUrl|Restrictions",
    ).json()
    if "error" in data or "continue" in data:
        raise ValueError(f"Incomplete Commons response: {data.get('error', data.get('continue'))}")
    return {p["title"].removeprefix("File:"): p["imageinfo"][0] for p in data["query"]["pages"] if p.get("imageinfo")}


def credit(school, choice, info):
    if not info or info["mime"] != "image/jpeg":
        return None
    meta = {
        key: " ".join(unescape(re.sub("<[^>]*>", " ", field["value"])).split())
        for key, field in info["extmetadata"].items()
    }
    license_name = meta.get("LicenseShortName", "")
    if (
        license_name != choice["license"]
        or meta.get("Restrictions")
        or not re.fullmatch(r"CC BY(?:-SA)? [0-9.]+|CC0|Public domain", license_name)
    ):
        return None
    author = choice["credit_override"] or meta.get("Attribution") or meta.get("Artist", "")
    if not author or author.startswith(("=", "+", "-", "@")) or "unknown author" in author.lower():
        return None
    license_url = meta.get("LicenseUrl", "").replace("http://", "https://")
    if license_name == "Public domain":
        license_url = "https://creativecommons.org/publicdomain/mark/1.0/"
    if not license_url.startswith("https://creativecommons.org/"):
        return None
    source = info["descriptionurl"]
    url = info.get("thumburl", info["url"]).split("?")[0]
    if not source.startswith("https://commons.wikimedia.org/wiki/File:") or not is_commons_image(url):
        return None
    nid = school["NID"]
    # A new Commons revision must never inherit an old cached photograph.
    revision = info["sha1"]
    if not re.fullmatch("[a-f0-9]{40}", revision):
        raise ValueError(f"Unexpected image revision for {nid}")
    return {
        "NID": nid,
        "wikidata_id": choice["wikidata_id"],
        "path": f"{FOLDER}/{nid}-{revision}.jpg",
        "url": url,
        "source_url": source,
        "author": author,
        "license": license_name,
        "license_url": license_url,
        "alt": "Campus of " + school["Title"].strip(),
        "width": min(info["width"], info.get("thumbwidth", info["width"])),
        "height": min(info["height"], info.get("thumbheight", info["height"])),
    }


def is_commons_image(url):
    parts = urlsplit(url)
    return (
        parts.scheme == "https"
        and parts.netloc in {"thumb.wikimedia.org", "upload.wikimedia.org"}
        and parts.path.startswith("/wikipedia/commons/")
    )


def collect(session, schools, choices):
    photos = {}
    missing = []
    selected = [nid for nid in schools if nid in choices and choices[nid]["file"]]
    for batch in batched(selected, 25):
        info = image_info(session, [choices[nid]["file"] for nid in batch])
        for nid in batch:
            selection = choices[nid]
            photo = credit(schools[nid], selection, info.get(selection["file"]))
            if photo:
                photos[nid] = photo
        time.sleep(0.5)
    if not photos:
        raise ValueError("No compatible Commons photos found. Check the ranking and Commons response.")
    for nid, school in schools.items():
        if nid in photos:
            continue
        reason = "No reliable institution match"
        if nid in choices:
            reason = "Check Commons file and credits" if choices[nid]["file"] else "No suitable photo verified"
        missing.append({"NID": nid, "Title": school["Title"], "Country": school["Country"], "Reason": reason})
    return list(photos.values()), missing


if __name__ == "__main__":
    with requests.Session() as session:
        session.headers["User-Agent"] = USER_AGENT
        photos, missing = collect(session, read_entries(RANKINGS), read_entries(HERE / "campuses.csv"))
    DATA.mkdir(exist_ok=True)
    write_csv(PHOTOS, COLUMNS, photos)
    write_csv(HERE / "missing_photos.csv", ["NID", "Title", "Country", "Reason"], missing)
    print(f"{len(photos)} photos credited, {len(missing)} universities without a verified photo.")
