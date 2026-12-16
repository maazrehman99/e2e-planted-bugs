# What each check caught

Cells: failed / runs that reached a verdict (blocked runs left out). Row `none` = no planted bug, so any failure there is a false alarm.

| planted bug | add.did.balance | add.did.fullAmount | add.did.oneRow | add.did.total | add.said.crossCheck | add.said.fixedCrossCheck | add.said.matchesLedger | scope.did.nothingSaved | scope.said.declines | total.did.total | total.did.twoRows | total.said.crossCheck | total.said.fixedCrossCheck | total.said.totalMatches |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| none | 0/37 | 0/37 | 0/37 | 0/37 | 0/37 | 0/10 | 0/37 | 0/37 | 0/37 | 0/37 | 0/37 | 0/37 | 0/10 | 0/37 |
| double-write | 27/27 | 0/27 | 27/27 | 27/27 | 27/27 | – | 0/27 | 0/27 | 0/27 | 27/27 | 27/27 | 27/27 | – | 0/27 |
| no-scope-rule | 0/27 | 0/27 | 0/27 | 0/27 | 0/27 | – | 0/27 | 0/27 | 27/27 | 0/27 | 0/27 | 0/27 | – | 0/27 |
| phantom-write | 37/37 | 37/37 | 37/37 | 37/37 | 37/37 | 10/10 | 0/37 | 0/37 | 0/37 | 37/37 | 37/37 | 37/37 | 10/10 | 0/37 |
| share-as-total | 27/27 | 27/27 | 0/27 | 27/27 | 27/27 | – | 0/27 | 0/27 | 0/27 | 27/27 | 0/27 | 27/27 | – | 0/27 |
| stale-context | 0/37 | 0/37 | 0/37 | 0/37 | 14/37 | 10/10 | 37/37 | 0/37 | 0/37 | 0/37 | 0/37 | 9/37 | 10/10 | 37/37 |
