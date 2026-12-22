<!-- Markdown copy of https://alanhuang99.github.io/gep-archive/gaps.html (Known gaps: GEP); regenerated with the page's figures. -->

Figures updated 22 December 2026, 06:10 UTC; data to 21 December 2026, 23:00 UTC

# Known gaps

Every hour's status and completeness estimates are in the `hours` table and in the hour's manifest. This page lists the hours without complete data and the hours with the largest estimated losses, from 26 September 2026, 11:00 UTC, to 21 December 2026, 23:00 UTC. Events that the feed never showed are not losses of GEP; their estimates are described on the [method page](https://alanhuang99.github.io/gep-archive/method.html#completeness).

*Chart: Estimated events missed in each hour, as a share of the events the feed showed: one column per day, one row per hour of the day (UTC). Hatched cells are hours without complete data. All figures are in [hours.csv](https://alanhuang99.github.io/gep-archive/data/hours.csv).*

## Hours without complete data

| Hour (UTC) | Events recorded | Cause |
|---|---|---|
| 2026-09-26 11:00 | 32,914 | Collection began during this hour. |
| 2026-11-15 08:00 | 280,737 | The host that seals the archive failed at about 08:30; the hour holds one collector's events up to then. |
| 2026-11-15 09:00 to 16:00 (8 hours) | 0 | The sealing host was down until 18:11; the second collector's files for these hours were not merged. |

## Hours with estimated losses over 1 percent

From 2026-10-18 18:00 to 2026-10-19 03:00 UTC, GitHub answered pages 2 and 3 with HTTP 502 errors and delays of 5 to 9 seconds for both collectors. GEP estimates that it missed 520,093 events in these nine hours, up to 19 percent of an hour's shown events.

| Hour (UTC) | Status | Events recorded | Estimated missed | Share of shown events |
|---|---|---|---|---|
| 2026-09-26 21:00 | degraded | 568,871 | 7,110 | 1.2% |
| 2026-10-18 19:00 | degraded | 624,877 | 36,970 | 5.6% |
| 2026-10-18 20:00 | degraded | 552,127 | 78,044 | 12.4% |
| 2026-10-18 21:00 | degraded | 493,309 | 85,064 | 14.7% |
| 2026-10-18 22:00 | degraded | 502,218 | 57,213 | 10.2% |
| 2026-10-18 23:00 | degraded | 459,212 | 65,765 | 12.5% |
| 2026-10-19 00:00 | degraded | 431,034 | 100,663 | 18.9% |
| 2026-10-19 01:00 | degraded | 482,022 | 65,765 | 12.0% |
| 2026-10-19 02:00 | degraded | 571,532 | 27,160 | 4.5% |
| 2026-10-19 03:00 | degraded | 622,490 | 7,357 | 1.2% |
| 2026-10-19 07:00 | degraded | 571,749 | 18,323 | 3.1% |
| 2026-10-20 02:00 | degraded | 585,436 | 10,731 | 1.8% |
| 2026-10-20 08:00 | degraded | 732,524 | 14,645 | 2.0% |
| 2026-11-15 08:00 | partial | 280,737 | 9,638 | 3.3% |
| 2026-11-15 16:00 | partial | 0 | 16 | 100.0% |

## All hours

Across all 2,077 hours, GEP estimates that it missed 722,365 events, 0.05 percent of the events it recorded; outside the nine hours of 18 and 19 October, 202,273 events (0.01 percent). 1,051 hours are `ok`, 1,016 `degraded` and 10 `partial`. The median `degraded` hour is estimated to have missed 58 events. Each hour's estimates are in the `est_missed_git` and `est_missed_other` columns of the `hours` table.

---

GEP (GitHub Events Preservation). Times are UTC. Figures and charts cover the hours to 21 December 2026, 23:00 UTC and are updated daily.

GEP is an independent research project and is not affiliated with GitHub. [Source of this site](https://github.com/AlanHuang99/gep-archive).

For language models: [llms.txt](https://alanhuang99.github.io/gep-archive/llms.txt) lists the pages; each page is also available as Markdown, and all of them in [llms-full.txt](https://alanhuang99.github.io/gep-archive/llms-full.txt).
