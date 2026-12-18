<!-- Markdown copy of https://alanhuang99.github.io/gep-archive/data.html (Data reference: GEP); regenerated with the page's figures. -->

Figures updated 18 December 2026, 06:10 UTC; data to 17 December 2026, 23:00 UTC

# Data reference

GEP publishes the same events in two forms: hourly files in Cloud Storage (`gs://gep-archive`), which are the archive of record, and tables in BigQuery (`gep-archive.gep`), loaded from those files every hour.

## Keys and time

- **Event key.** GitHub restarted its event ids on 8 October 2025 in two sequences, one for Push, Create and Delete events and one for all other types, and ids of 2026 repeat ids of 2020 and 2021. Within GEP an event is identified by (`id`, `type`); across archives that cover earlier years, by (`id`, `type`, `created_at`).
- **Arrival hour.** Each event is filed in the UTC hour in which GEP first received it. Since late October 2026 almost every Push, Create and Delete event reaches the feed more than an hour after its `created_at`, at a median of about a day; events of other types arrive about five minutes after theirs. Some events carry a `created_at` days or years earlier.
- **Partition date.** `event_date` is the date of `created_at`, or the date of arrival when `created_at` is missing, later than the arrival, or more than 24 hours before it (`backdated` marks the last case). Push, Create and Delete events more than 24 hours late, 37 to 58 percent of them a week from 26 October to 15 December 2026, are therefore in the partition of their arrival date.
- **When a day is complete.** A day's `event_date` partition holds events of that day's arrival hours and the next day's, so it is complete once the next day's last hour is published; the [`hours` table](https://alanhuang99.github.io/gep-archive/data.html#hours) lists every published hour, and hours are published about half an hour after they end. Counted by `created_at`, a day's Push, Create and Delete events keep arriving for two to three days.

## BigQuery

All tables are in the dataset `gep-archive.gep` (location `US`). `events` and the four typed tables are partitioned by `event_date` and require a filter on it.

BigQuery bills a query by the columns it reads. A dry run reports the whole `payload` column as the upper bound, while a query that reads single fields of `payload` is billed far less than that bound. The typed tables hold the fields of the most common event types as columns and are the least expensive way to read them.

### `events`

One row per event received by GEP. Clustered by `type`, `repo_name`, `actor_login`.

| Column | Type | Meaning |
|---|---|---|
| `event_id` | INT64 | GitHub event id |
| `type` | STRING | Event type, for example `PushEvent` |
| `created_at` | TIMESTAMP | Event time reported by GitHub |
| `event_date` | DATE | Partition date (see above) |
| `backdated` | BOOL | `created_at` is more than 24 hours before GEP first received the event |
| `repo_id`, `repo_name` | INT64, STRING | Repository |
| `actor_id`, `actor_login`, `actor_display_login` | INT64, STRING, STRING | Account that caused the event |
| `org_id`, `org_login` | INT64, STRING | Organization, when the repository belongs to one |
| `public` | BOOL | As sent by GitHub |
| `payload` | JSON | Event payload as GitHub sent it; read fields with dot notation, for example `JSON_VALUE(payload.action)` |
| `observed_at` | TIMESTAMP | When GEP first received the event |
| `archive_hour` | TIMESTAMP | Arrival hour: the hourly file that holds the event; joins `hours.hour` |
| `seen_by` | ARRAY<STRING> | GEP collectors that received the event |
| `sha` | STRING | First 16 hex digits of BLAKE2b over the event with sorted keys |
| `variants` | INT64 | Number of other contents GEP received for this event key, when there were any |

### Typed tables

Each typed table holds the events of one type with these columns first: `event_id`, `created_at`, `event_date`, `backdated`, `archive_hour`, `repo_id`, `repo_name`, `actor_id`, `actor_login`, `org_login`. The remaining columns are payload fields; a field GitHub did not send is null, or an empty array for list columns.

| Table | Event type | Payload columns |
|---|---|---|
| `pull_requests` | `PullRequestEvent` | `action`, `pr_number`, `pr_id`, `base_ref`, `base_sha`, `base_repo_id`, `base_repo_name`, `head_ref`, `head_sha`, `head_repo_id`, `head_repo_name`, `label` (the label a `labeled` or `unlabeled` action names), `labels`, `assignees` |
| `pushes` | `PushEvent` | `push_id`, `push_ref`, `push_head`, `push_before`, `repository_id` |
| `issues` | `IssuesEvent` | `action`, `issue_number`, `issue_id`, `issue_title`, `issue_body`, `issue_state`, `issue_state_reason`, `issue_author`, `issue_author_id`, `issue_author_type`, `issue_comments`, `issue_created_at`, `issue_updated_at`, `issue_closed_at`, `issue_locked`, `issue_type`, `milestone`, `labels`, `assignees` |
| `issue_comments` | `IssueCommentEvent` | `action`, `comment_id`, `comment_body`, `comment_created_at`, `comment_updated_at`, `comment_author`, `comment_author_id`, `comment_author_type`, `via_app` (slug of the GitHub App that posted the comment), `issue_number`, `issue_id`, `issue_title`, `issue_state`, `on_pull_request` |

Since October 2025 GitHub sends smaller payloads for pull request and push events ([GitHub changelog](https://github.blog/changelog/2025-08-08-upcoming-changes-to-github-events-api-payloads/)); the typed columns carry what the feed still sends.

### `hours`

One row per sealed hour (its latest version), to join with any event table on `archive_hour = hour`.

| Column | Meaning |
|---|---|
| `hour` | Arrival hour (UTC) |
| `version` | Version of the hour; a correction writes a new version |
| `status` | `ok`, `degraded` (events presumed missed, or a short interruption) or `partial` (a collector's data or the whole hour missing); see the [method page](https://alanhuang99.github.io/gep-archive/method.html#status) |
| `events`, `events_git`, `events_other` | Events recorded: all, the Push, Create and Delete sequence, and all other types |
| `est_unexposed_git`, `est_unexposed_other` | Estimated events the feed never showed, per sequence |
| `est_missed_git`, `est_missed_other` | Estimated events the feed showed and GEP did not record, per sequence |
| `est_exposure_rate_git`, `est_exposure_rate_other` | Estimated share of each sequence's events that the feed showed |
| `est_capture_rate` | Estimated share of the shown events that GEP recorded |
| `pollers_missing`, `status_reasons` | Collectors missing at sealing, and the reasons for the status |
| `sealed_at`, `gep_version` | When and by which version of GEP the hour was sealed |
| `manifest` | The hour's full manifest as JSON |

### `events_gharchive`

A view of `events` with GH Archive's columns: `type`, `public`, `payload` (a JSON string), `repo`, `actor` and `org` (records), `created_at`, `id` (a string) and `other`, plus `event_date` and `archive_hour`. Queries written for that layout run against it with a new table name and a filter on `event_date`. Reading `payload` through the view reads whole payloads.

## Example queries

Events by type on one day:

```
SELECT type, COUNT(*) AS events
FROM `gep-archive.gep.events`
WHERE event_date = '2026-11-18'
GROUP BY type
ORDER BY events DESC;
```

Status and completeness of recent hours:

```
SELECT hour, status, events, est_exposure_rate_git, est_exposure_rate_other, est_capture_rate
FROM `gep-archive.gep.hours`
WHERE hour >= '2026-11-18'
ORDER BY hour;
```

One payload field, read from the JSON column:

```
SELECT JSON_VALUE(payload.action) AS action, COUNT(*) AS events
FROM `gep-archive.gep.events`
WHERE event_date = '2026-11-18' AND type = 'IssuesEvent'
GROUP BY action
ORDER BY events DESC;
```

Pull request actions in one repository over a week, from a typed table:

```
SELECT action, COUNT(*) AS events
FROM `gep-archive.gep.pull_requests`
WHERE event_date BETWEEN '2026-11-12' AND '2026-11-18'
  AND repo_name = 'microsoft/vscode'
GROUP BY action
ORDER BY events DESC;
```

A query in GH Archive's layout:

```
SELECT repo.name AS repo, COUNT(*) AS stars
FROM `gep-archive.gep.events_gharchive`
WHERE event_date = '2026-11-18' AND type = 'WatchEvent'
GROUP BY repo
ORDER BY stars DESC
LIMIT 20;
```

Events of complete hours only, by joining `hours`:

```
SELECT e.type, COUNT(*) AS events
FROM `gep-archive.gep.events` AS e
JOIN `gep-archive.gep.hours` AS h ON e.archive_hour = h.hour
WHERE e.event_date = '2026-11-18' AND h.status = 'ok'
GROUP BY e.type
ORDER BY events DESC;
```

## Files in Cloud Storage

The bucket `gs://gep-archive` uses Requester Pays; every request needs `--billing-project=YOUR_PROJECT` (gcloud) or `userProject` (API). List with a prefix or a wildcard, for example `'gs://gep-archive/raw/2026/11/18/*'`.

```
raw/YYYY/MM/DD/YYYY-MM-DD-HH[.vN].ndjson.gz        the events of one arrival hour, one line per event
keys/YYYY/MM/DD/YYYY-MM-DD-HH[.vN].keys.gz         the hour's keys, sorted "id type" lines
variants/YYYY/MM/DD/YYYY-MM-DD-HH[.vN].ndjson.gz   other contents received for keys that had more than one
manifests/YYYY/MM/DD/YYYY-MM-DD-HH[.vN].json       the hour's manifest; its presence means the hour is sealed
```

Version 1 of an hour has no suffix and is never overwritten. A correction is a new version (`.v2`, `.v3`) whose manifest gives the reason. A version that only revises the completeness measurement replaces the manifest and keeps the earlier data files, which its manifest names.

### Event lines

Each line wraps the event exactly as GitHub returned it in an envelope; lines are sorted by (`created_at`, `id`):

```
{"gep":{"v":1,"observed_at":"2026-09-26T07:07:40.547123Z","poller":"a","tick":41152,"req":123456,"page":1,"pos":17,"sha":"9f2c61d04a7be311","seen_by":["a","b"]},"event":{...}}
```

- `event`: the event object as GitHub returned it, key order kept. Taking `.event` of each line gives one event per line.
- `observed_at`: when the response that first contained the event was received; `poller`, `tick`, `req`, `page`, `pos`: which collector, read, page and position.
- `sha`: first 16 hex digits of BLAKE2b over the event with sorted keys. `seen_by`: every collector that received the event. `variants`: present when other contents were received for the same key.

### Manifests

A manifest records the hour's identity and provenance (`hour`, `version`, `supersedes`, `reason`, `sealed_at`, `gep_version`, `api_version`), the files written with their SHA-256 checksums, the event counts by type and by id sequence, the spread of arrival lags, per-collector statistics, the `status` with its reasons, and the completeness measurement: snapshots read per page, and per sequence the ids seen, the covered id span, the estimated events unexposed and missed, and the exposure and capture rates. Example: [manifest of 2026-11-19, 17:00 UTC](https://alanhuang99.github.io/gep-archive/samples/2026-11-19-17.json).

---

GEP (GitHub Events Preservation). Times are UTC. Figures and charts cover the hours to 17 December 2026, 23:00 UTC and are updated daily.

GEP is an independent research project and is not affiliated with GitHub. [Source of this site](https://github.com/AlanHuang99/gep-archive).

For language models: [llms.txt](https://alanhuang99.github.io/gep-archive/llms.txt) lists the pages; each page is also available as Markdown, and all of them in [llms-full.txt](https://alanhuang99.github.io/gep-archive/llms-full.txt).
