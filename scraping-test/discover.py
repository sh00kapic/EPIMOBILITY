"""Suggest unreviewed photos using exact QS profile links in Wikidata."""

from urllib.parse import unquote

import requests
from main import HERE, RANKINGS, USER_AGENT, get, write_csv
from photos import read_entries

QUERY = """
SELECT ?slug ?item ?image ?category WHERE {
  ?item wdt:P5584 ?slug .
  OPTIONAL { ?item wdt:P18 ?image }
  OPTIONAL { ?item wdt:P373 ?category }
}
"""


def suggestions(schools, bindings):
    by_slug = {school["Source"].rsplit("/", 1)[-1]: school for school in schools.values()}
    for result in bindings:
        school = by_slug.get(result["slug"]["value"])
        if not school:
            continue
        file = unquote(result.get("image", {}).get("value", "").rsplit("/", 1)[-1]).replace("_", " ")
        if file and not file.lower().endswith((".jpg", ".jpeg")):
            file = ""
        yield {
            "NID": school["NID"],
            "Title": school["Title"],
            "Country": school["Country"],
            "wikidata_id": result["item"]["value"].rsplit("/", 1)[-1],
            "file": file,
            "category": result.get("category", {}).get("value", ""),
        }


if __name__ == "__main__":
    with requests.Session() as session:
        session.headers["User-Agent"] = USER_AGENT
        data = get(session, "https://query.wikidata.org/sparql", query=QUERY, format="json").json()
    write_csv(
        HERE / "suggestions.csv",
        ["NID", "Title", "Country", "wikidata_id", "file", "category"],
        suggestions(read_entries(RANKINGS), data["results"]["bindings"]),
    )
