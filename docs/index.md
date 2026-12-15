<!-- Markdown copy of https://alanhuang99.github.io/gep-archive/ (GEP: GitHub Events Preservation); regenerated with the page's figures. -->

Figures updated 15 December 2026, 21:50 UTC; data to 14 December 2026, 23:00 UTC

# GitHub's public events, recorded hour by hour

GEP keeps a continuous record of GitHub's public events feed. Every hour it publishes the events it received, together with a measurement of how complete that hour is. Since 26 September 2026 it has sealed **1,909** hours holding **1,301,476,555** events, about 18 million a day.

*Chart: Every hour since collection began: one column per day, one row per hour of the day (UTC), each cell shaded by its number of events on the scale below the grid. Hatched cells are hours without complete data, listed on the [known gaps](https://alanhuang99.github.io/gep-archive/gaps.html) page. Point at a cell, or select the grid and use the arrow keys, for that hour's figures; all of them are in [hours.csv](https://alanhuang99.github.io/gep-archive/data/hours.csv).*

## Access

Anyone with a Google account can read the data. GEP pays for storage. Queries, downloads and other operations are billed to the user's own Google Cloud project.

### BigQuery

Dataset `gep-archive.gep` in the `US` location, updated every hour:

| Table | Contents |
|---|---|
| `events` | One row per event: the top-level fields as columns, the payload as JSON. Partitioned by day, clustered by event type, repository and actor. |
| `pull_requests`, `pushes`, `issues`, `issue_comments` | The payload fields of these event types as typed columns. |
| `hours` | One row per sealed hour with its status and completeness measurement. |
| `events_gharchive` | A view of `events` in GH Archive's column layout. |

```
SELECT type, COUNT(*) AS events
FROM `gep-archive.gep.events`
WHERE event_date = '2026-11-18'
GROUP BY type
ORDER BY events DESC;
```

The event tables require a filter on `event_date`. Columns, partitioning and more examples are on the [data page](https://alanhuang99.github.io/gep-archive/data.html). Queries run in, and are billed to, the project of the user who runs them ([BigQuery pricing](https://cloud.google.com/bigquery/pricing)).

### Cloud Storage

Bucket `gs://gep-archive` holds the archive of record: for every hour, one compressed file of newline-delimited JSON, its manifest and its list of event keys. The bucket uses [Requester Pays](https://cloud.google.com/storage/docs/requester-pays): every request names the requester's billing project, which pays for operations, data retrieval and network transfer.

```
gcloud storage ls --billing-project=YOUR_PROJECT 'gs://gep-archive/manifests/2026/11/18/*'
gcloud storage cp --billing-project=YOUR_PROJECT gs://gep-archive/raw/2026/11/18/2026-11-18-12.ndjson.gz .
```

The folders `raw/`, `keys/`, `variants/` and `manifests/` are readable. Files older than 30 days are kept in the Archive storage class, which adds a retrieval charge per gigabyte read.

## What the record shows

More views of every hour, with their values for download, are in [Explore the record](https://alanhuang99.github.io/gep-archive/explore/).

### A week on GitHub

Mean events per hour, by day of the week and hour of the day (UTC), over every hour with complete data.

### Event types

Events recorded by type since 26 September 2026, with each type's share of all events.

### How much of the feed GitHub shows

Page 1 of GitHub's feed holds Push, Create and Delete events. In most hours GitHub publishes more of them per second than the page holds, so a share of them is never shown to any client. Events of all other types are shown almost completely. GEP estimates both shares every hour from the gaps in GitHub's event id sequences; the [method page](https://alanhuang99.github.io/gep-archive/method.html#completeness) describes how. The chart gives the estimated share of each sequence's events that the feed showed, per day.

## How it is collected

Two collectors on two hosts read GitHub's `GET /events` endpoint around the clock, about 42,000 requests an hour, with pooled credentials. Every hour their records are merged, deduplicated, checked and sealed. The completeness of each hour is estimated from gaps in GitHub's event id sequences. The [method page](https://alanhuang99.github.io/gep-archive/method.html) describes the feed, the collection and the measurement; the [known gaps page](https://alanhuang99.github.io/gep-archive/gaps.html) lists the hours with the largest losses.

## Release status

This is GEP's first release. Table and file layouts may change; changes will be listed on this site.

GEP's documentation and its compilation of the data (envelopes, manifests, completeness estimates and tables) are released under the [Creative Commons Attribution 4.0 International license](https://creativecommons.org/licenses/by/4.0/) (CC BY 4.0). The events themselves are GitHub's public data, served by GitHub's REST API, and remain subject to [GitHub's terms](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service).

## Contact

Questions, corrections and removal requests: [open an issue](https://github.com/AlanHuang99/gep-archive/issues). GEP is maintained by Alan (Ao) Huang, Miami Business School, University of Miami.

---

GEP (GitHub Events Preservation). Times are UTC. Figures and charts cover the hours to 14 December 2026, 23:00 UTC and are updated daily.

GEP is an independent research project and is not affiliated with GitHub. [Source of this site](https://github.com/AlanHuang99/gep-archive).

For language models: [llms.txt](https://alanhuang99.github.io/gep-archive/llms.txt) lists the pages; each page is also available as Markdown, and all of them in [llms-full.txt](https://alanhuang99.github.io/gep-archive/llms-full.txt).
