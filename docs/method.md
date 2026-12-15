<!-- Markdown copy of https://alanhuang99.github.io/gep-archive/method.html (Method: GEP); regenerated with the page's figures. -->

Figures updated 15 December 2026, 20:06 UTC; data to 14 December 2026, 23:00 UTC

# Collection and completeness

## The feed

GitHub publishes public activity (pushes, pull requests, issues, comments, reviews, releases, forks, stars and other event types) through its REST endpoint `GET /events`. GEP's own measurements since 26 September 2026 show:

- The endpoint returns the latest 300 public events in three pages of 100; page 4 is refused. The feed runs about 300 seconds behind real time.
- The feed is one snapshot per second, the same for every client: reads within the same second return the same pages, so more collectors add availability, not coverage.
- Page 1 holds Push, Create and Delete events; pages 2 and 3 hold all other types.
- Consecutive snapshots of page 1 do not overlap. Each shows about 100 events, and in most hours GitHub publishes more Push, Create and Delete events per second than one page holds, so a share of them is never shown to any client, however often it reads. Page 1 also skips 5 to 9 percent of seconds for every client.
- Events of the other types fit pages 2 and 3 and are shown almost completely.
- Event ids follow the order in which GitHub publishes events, not `created_at`. Since 8 October 2025 there are two id sequences: one for Push, Create and Delete events and one for all other types.

## Collection

Two collectors run on two hosts, a workstation and a rented server. Each reads page 1 about four times a second and pages 2 and 3 once a second; together they send about 42,000 requests an hour. They authenticate with pooled credentials: 48 installations of eight GitHub Apps and five personal access tokens. GEP caps its own use at 50,000 requests an hour, identifies itself with the User-Agent `gep-collector/<version> (GitHub Events Preservation)`, backs off on every rate-limit response, and requests REST API version `2022-11-28`. Each collector writes every event the first time it sees it, with the time and position of that read, and a record of every request.

## Sealing

Five minutes after an hour ends, GEP merges the collectors' records of that hour by (`id`, `type`), keeps the first sighting of each event and notes which collectors received it, and writes the hour as one compressed file sorted by (`created_at`, `id`), with its key list and a manifest that carries SHA-256 checksums of the files. Sealing waits while a collector's data is still being transferred; data of a collector that arrives after its hour was sealed is merged into a new version of the hour. A sealed version is never overwritten.

## Completeness measurement

For every hour and each id sequence, GEP estimates how many events the feed never showed and how many it showed but GEP did not record. Within a sequence, each page read covers a contiguous range of ids. Over the hour, the ranges GEP read form the covered span, and every stretch of ids between covered ranges is classified by the reads that showed its two edges:

- **Unexposed.** The stretch lies between two consecutive snapshots, or between snapshots the page skipped while GEP was reading it at least once a second. The feed never showed these events.
- **Missed.** GEP's own reads had a hole of more than a second there, so a snapshot may have been served without being read. A missed stretch is charged at most one page of events per unread snapshot; the rest of it counts as unexposed.

The number of events in a stretch is its length in ids times the density of recorded events per id in that sequence and hour. Each manifest reports, per sequence, the estimated events unexposed and missed and the **exposure rate**, the estimated share of the sequence's events that the feed showed; and for the hour the **capture rate**, the estimated share of the shown events that GEP recorded. The two collectors give a second check: the manifest counts the events seen by one or both and reports the Chapman estimate of the hour's total, a lower bound because both read the same feed.

### Status of an hour

| Status | Rule |
|---|---|
| partial | The hour has no events; or a collector that ran during the hour has no data for it, or had not confirmed the hour complete when it was sealed; or no collector read the feed for more than 60 seconds in total. |
| degraded | At least one event presumed missed; or a shorter interruption (more than 10 seconds without a read); or an unfinished or truncated collector file was used. |
| ok | None of the above. |

A configured collector that did not run during the hour is listed in `pollers_missing` without lowering the status.

## Measurements so far

Over the 1,909 hours from 26 September 2026, 11:00 UTC, to 14 December 2026, 23:00 UTC:

| Measure | Value |
|---|---|
| Push, Create and Delete events the feed showed, per hour | median 63.5% (10th to 90th percentile: 51.6 to 76.7%); 55.6% in the first two weeks, 71.9% in the last two; 67.4% on weekdays, 57.9% at weekends |
| Events of other types the feed showed, per hour | median 99.76% (10th percentile: 98.93%) |
| Shown events that GEP recorded, per hour | median 100% (10th percentile: 99.97%; 1st percentile: 99.63%) |
| Events the feed never showed (estimate) | 407 million, 24% of the estimated total |
| Events GEP missed (estimate) | 728,032, 0.06% of the events recorded |
| Hours `ok`, `degraded`, `partial` | 962, 937, 10 |

The [overview](https://alanhuang99.github.io/gep-archive/) charts the share of each sequence's events that the feed showed, per day.

## Changes in GitHub's feed

Confirmed changes to the feed and its payloads, newest first.

| Date | Change | Source |
|---|---|---|
| 2026-09-29 | About half of page-1 answers carry a `Last-Modified` 2,500 to 2,800 seconds behind their `Date` header instead of about 300 seconds, on content also served under its own second (in some hours in October, in every hour since 27 October). Pages 2 and 3 are not affected. GEP 0.1.3 ignores these labels in its measurement; hours sealed earlier were reassessed in new manifest versions. | GEP request records |
| 2026-03-10 | REST API version `2026-03-10` released; it removes fields that appear in event payloads (`assignee`, `merge_commit_sha`, `has_downloads`, `use_squash_pr_title_as_default`). GEP requests version `2022-11-28`. | `GET /versions`; GitHub REST API breaking changes |
| 2025-10-08 | Event ids restarted: the single sequence ended near 55.79 billion; Push, Create and Delete events draw from one new sequence (5.07 billion on 8 October 2025) and all other types from another (3.93 billion). Ids of 2026 repeat ids of 2020 and 2021. | Event ids in GH Archive files |
| 2025-10-07 | Smaller payloads in the Events API: most `pull_request` fields (the payload keeps `base`, `head`, `id`, `number` and `url`), the push commit list and counts, and `author_association` removed. | [GitHub changelog, 8 August 2025](https://github.blog/changelog/2025-08-08-upcoming-changes-to-github-events-api-payloads/) |

---

GEP (GitHub Events Preservation). Times are UTC. Figures and charts cover the hours to 14 December 2026, 23:00 UTC and are updated daily.

GEP is an independent research project and is not affiliated with GitHub. [Source of this site](https://github.com/AlanHuang99/gep-archive).

For language models: [llms.txt](https://alanhuang99.github.io/gep-archive/llms.txt) lists the pages; each page is also available as Markdown, and all of them in [llms-full.txt](https://alanhuang99.github.io/gep-archive/llms-full.txt).
