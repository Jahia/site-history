## What the history holds

- Jahia records the `default` workspace only. An edit made in the `live` workspace leaves no row.
- Jahia does not log the actions of the user `system`. A script that runs as `system`, such as a Groovy script, leaves no row.
- When a whole site is published for the first time, Jahia writes a `published` row for the site node only. A node that changes later gets its own `published` row when it is published again.
- The table includes the `accessed` rows. Jahia writes one `accessed` row on each read of a file, and guest reads count too.
- The module hides the rows of the properties `j:lastPublished` and `j:lastPublishedBy`, and `totalCount` does not count them. A publication writes a row of each property for each published node, and the `published` row of the node stays listed.
- Jahia 8.2.4.0 deletes the rows that are older than 13 months. On Jahia 8.2.3, a purge in December keeps 1 year of rows.
- A moved node keeps the old path on its old rows. Those rows stay listed under the old path.
- A site that is deleted and created again with the same key shows the rows of the old site until the purge deletes them.
- The history table holds no node type, so the table cannot sort or filter the rows by content type.

## Access and users

- The module filters no row by ACL. A user with `viewSiteHistory` on the site sees every row of the site, including the rows of a node that the user cannot read.
- The user column holds the user name without its realm. A site user and a global user with the same user name share their rows.
- The user picker of jContent lists the existing users only. The rows of a deleted user stay in the table, and you type the user name to list them.
- MySQL, MariaDB and SQL Server often compare the user names without case. On these databases, `userKeys: ["jdoe"]` also selects the rows of the user `JDoe`.

## Integration with jContent

- The User filter and the Path filter call `window.CE_API.openPicker`, which jContent sets and the Jahia Academy does not document. The two fields hide their picker icon when jContent does not set this function.
- The Locate link reads entries of the jContent registry that the Jahia Academy does not document: the `accordionItem` entries, `jcontent/utils` and the redux action `jcontentGoto`. It selects the node with the redux actions `CM_SET_PREVIEW_SELECTION` before jContent 3.7.0 and `CM_SET_SIDE_PANEL_SELECTION` from 3.7.0.
- A new tab that the Locate link opens shows the folder or the page of the node. A jContent URL holds no selection, so the tab does not select the node.

## Sort order across databases

Each database sorts text with its own collation. Jahia writes an empty message as an empty string and an empty property as NULL.

- In ascending order, MariaDB, MySQL and SQL Server put both first.
- PostgreSQL and Derby put an empty string first and NULL last, so an empty message comes first and an empty property comes last.
- Oracle stores an empty string as NULL and puts NULL last. On Oracle, a sort by path compares the first 1,000 characters of each path.

## Performance

- No database index covers the path column, the action column or the user column, so a count reads the whole history table. On Jahia 8.2.4 and newer, a count with a date filter reads only the rows of its date range, through the date index.
- A sort on any column except Date reads every row that matches the filters for each page, because no database index covers the other columns. On PostgreSQL, a sort by path also reads the large object of the path of each of these rows.
- The first page of a site with few rows reads most of the date index. A filter that matches few rows has the same cost on any site. Jahia 8.2.3 and older have no date index.
- The page of the module asks for `totalCount` and `entries` in one request. On a site with few rows, or with a filter that matches no row, this request took up to 7.3 seconds.

### Measured times

The table gives the worst time of one GraphQL request with 2,000,000 rows on MariaDB and Jahia 8.2.4. The rows have 5 actions, 10 folders and 200 users, and the date filter covers 24 hours.

| Filter | `totalCount` | `entries(limit: 20)` |
|---|---|---|
| None | 2.2 s | 5.4 s |
| `actions` | 2.0 s | 5.6 s |
| `path` | 2.1 s | 6.2 s |
| `fromTimestamp` and `beforeTimestamp` | 0.17 s | 0.12 s |
| `actions`, the dates and `path` | 0.17 s | 0.11 s |
| `userKeys`, 1 user with rows | 1.5 s | 0.14 s |
| `userKeys`, 5 users with rows | 1.4 s | 0.064 s |
| `userKeys`, 1 user with no row | 1.5 s | 4.4 s |
| `userKeys` and the dates | 0.15 s | 0.091 s |

The `userKeys` rows come from a later run with the same seed. In that run, a request with no filter took 1.5 s for `totalCount` and 4.4 s for `entries(limit: 20)`.
