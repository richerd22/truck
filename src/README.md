# The Truck - source

`build.py` turns `content/` (markdown parts, source tables and JSON data) into the static site at the repo root.

    TRUCK_REPORT=src/content TRUCK_OUT=. STRICT=1 python3 src/build.py
    TRUCK_OUT=. python3 src/og.py <source count>

Footnotes are `[^key]` in the parts; keys map to URLs in `content/frag/*-sources.tsv`.
Datasets (`*-tunes.json`, `*-makers.json`, `*-calls.json`, `*-rules.json`) become /tunes/, /makers/, /calls/ and /rules/, each also published as JSON.
The hub's street lives in `app.js` (150 meters of road, listener in the middle, Doppler at 25 mph) and `style.css` (`.tk`). Three of its tunes are long out of copyright; the fourth was written for the page.
