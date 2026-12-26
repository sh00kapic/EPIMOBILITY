"""Download credited Commons files and regenerate the local review gallery."""

import re
import time
from html import escape
from pathlib import Path

import requests
from main import RANKINGS, USER_AGENT, get
from photos import DATA, FOLDER, PHOTOS, is_commons_image, read_entries


def download(session, photo, directory):
    name = Path(photo["path"]).name
    if not re.fullmatch(r"[0-9]+-[a-f0-9]{40}\.jpg", name) or not name.startswith(photo["NID"] + "-"):
        raise ValueError(f"Unexpected photo filename: {name}")
    if not is_commons_image(photo["url"]):
        raise ValueError(f"Unexpected download host for {name}")
    target = directory / name
    cached = target.is_file()
    if cached:
        content = target.read_bytes()
    else:
        response = get(session, photo["url"])
        if response.headers.get("Content-Type", "").split(";")[0] != "image/jpeg":
            raise ValueError(f"Expected a JPEG for {name}")
        content = response.content
    if not content.startswith(b"\xff\xd8\xff") or b"\xff\xd9" not in content[-8192:]:
        raise ValueError(f"Invalid JPEG: {name}")
    if not cached:
        temp = target.with_suffix(".jpg.part")
        temp.write_bytes(content)
        temp.replace(target)
        time.sleep(0.5)
    return name


def gallery(session, schools, photos, directory):
    directory.mkdir(exist_ok=True, parents=True)
    cards = []
    for nid, photo in photos.items():
        name = download(session, photo, directory)
        school = schools[nid]
        if not photo["source_url"].startswith("https://commons.wikimedia.org/wiki/File:") or not photo[
            "license_url"
        ].startswith("https://creativecommons.org/"):
            raise ValueError(f"Invalid credit links for {nid}")
        cards.append(
            f'<figure><a href="{name}"><img loading="lazy" src="{name}" alt="{escape(photo["alt"])}"></a>'
            f"<figcaption><b>{escape(school['Title'])}</b>{escape(school['Country'])} · QS {escape(school['Rank'])} · "
            f'{nid}<br>{escape(photo["author"])} · <a href="{escape(photo["source_url"])}">Commons</a> · '
            f'<a href="{escape(photo["license_url"])}">{escape(photo["license"])}</a></figcaption></figure>'
        )
    header = """<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>QS Asia · University photos</title>
<style>
body{font:16px/1.5 system-ui;color:#192947;background:#f4f6fa;margin:3vw auto;padding:0 3vw;max-width:1640px}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr));gap:20px}
figure{background:white;border-radius:12px;margin:0}img{width:100%;aspect-ratio:3/2;object-fit:cover}
figcaption{padding:14px;overflow-wrap:anywhere;font-size:14px}b{display:block;font-size:16px}a{color:#154da2}
</style><h1>QS Asia · University photos</h1>
"""
    body = f'<p>{len(cards)} photos · <a href="../../photos.csv">Download credits</a></p><main>'
    temp = directory / "index.html.part"
    temp.write_text(header + body + "\n".join(cards) + "</main></html>\n", encoding="utf-8")
    temp.replace(directory / "index.html")


if __name__ == "__main__":
    with requests.Session() as session:
        session.headers["User-Agent"] = USER_AGENT
        gallery(session, read_entries(RANKINGS), read_entries(PHOTOS), DATA / FOLDER)
    print(f"Open {DATA / FOLDER / 'index.html'}")
