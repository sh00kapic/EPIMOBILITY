# QS Asia and Wikimedia Commons

These scripts build a local review catalogue. The application still uses its seeded demo data.
The snapshot covers Asia only. It includes a single campus photo per matched institution.

## Reproduce the collection

Install [uv](https://docs.astral.sh/uv/). From the repository root, run the following commands
in order. The scraper has its own Python 3.13 environment and lockfile.

```sh
cd scraping-test
uv run --python 3.13 --frozen main.py
uv run --python 3.13 --frozen photos.py
uv run --python 3.13 --frozen download.py
```

Open `../data/destinations/qs-asia/index.html` in a browser. The first download takes about
200 MB. Run the last command again after a network interruption to reuse completed images.
Generated files stay local. The offline checks run with `uv run --python 3.13 --frozen python -m pytest -q`.

| Script | Inputs and outputs |
| --- | --- |
| `main.py` | Read [QS Asia](https://www.topuniversities.com/asia-university-rankings) ranking 4085811. Save identifiable entries and profile URLs to `asia_university_rankings.csv`. Skip anonymous ranking placeholders. A partial response leaves the previous CSV intact. |
| `photos.py` | Join the ranking to `campuses.csv` by QS ID (`NID`). Query [Commons file metadata](https://www.mediawiki.org/wiki/API:Imageinfo) for the current author, license, source and preview. Write `../data/photos.csv` and `missing_photos.csv`. |
| `download.py` | Download the credited JPEGs, cache them by QS ID and Commons file revision, and build the gallery. Paths in the credits CSV are relative to `data/`. Dimensions come from Commons. |

## Review new or missing matches

After collecting QS profiles, run `uv run --python 3.13 --frozen discover.py` to generate
`suggestions.csv`. It matches profile URLs against [Wikidata's QS identifier](https://www.wikidata.org/wiki/Property:P5584)
and lists image and category candidates. New suggestions require review before inclusion.

1. Check the campus, city and country against the QS profile and Wikidata item. For missing
   identifiers, check the university's Wikipedia article and its linked Commons category.
2. Select a campus JPEG on Commons. Exclude logos, people-only portraits and unrelated images.
   Record the QS ID, Wikidata ID, Commons filename without the `File:` prefix, and exact short
   license name in `campuses.csv`. Keep the filename and license blank for a confirmed university
   without a suitable image. Use `credit_override` only for an explicit source credit.
3. Rerun the metadata and download commands. Review the missing report for changed licenses or
   missing files. Check each selected credit against its file page, especially entries marked
   “assumed”, and replace the generated campus labels with descriptive alt text before publication.

The initial review combined QS profile matches, Wikipedia articles in English and local languages,
Wikidata images and Commons categories. The checked-in selections preserve those manual decisions.
The December 2026 run found 1,532 identifiable universities and 1,137 credited photos.
The other 395 entries had no reliable match or no suitable photo. Live results can change.
