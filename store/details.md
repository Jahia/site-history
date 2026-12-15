## Where to find the page

Open jContent on a site, then open the **Additional** accordion and select **Site history**. The page URL has this form:

```text
/jahia/jcontent/<siteKey>/<language>/apps/siteHistory
```

A user needs the permissions `additionalAccordionAccess` and `viewSiteHistory` on the site node. The Installation tab describes them.

## Action bar

The action bar under the page title holds the Refresh button and the Clear filters button.

- Refresh loads the total and the rows of the table again, with the same page, sort and filters. The table shows its loader until the rows arrive. When the page on screen is past the last page, the table shows the last page.
- Clear filters removes every filter and returns the table to page 1. The button is disabled while no filter is set.

## The table

The table has 11 columns and shows the newest row first.

### Pages

A page shows 100 rows, and you can choose 20 or 50 rows instead. The pager stays at the bottom of the table while you scroll the rows, and a new page opens on its first row.

### Sort

You can sort the table by the Date, User, Property, Action, Path, UUID or Message column. A click on the title of the column sorts the rows, and a second click reverses the order.

- The table returns to page 1 when the sort changes.
- Rows with an equal value show the newest row first.
- The User column sorts by user name, and the Property column sorts by property name. These names can differ from the text in the cell.
- The table returns to the newest row first after a reload, and when you hide the sorted column.

### Show and hide columns

The column button at the right end of the filter row lists the visible columns and the hidden columns, and a click on a column shows or hides it. The UUID and Message columns are hidden until you show them.

The browser keeps the choice in its local storage under the key `siteHistory.columns`, so another browser shows the default columns.

The page query skips the fields of a hidden column, so a hidden User, Name, Content type or Property column saves a lookup per row.

### Columns

| Column | Content |
|---|---|
| Date | The date of the action, in the date format of the UI language. The module formats dates in English, French and German, and it uses English for any other UI language. |
| User | The first name and the last name of the user, or the user name when the names are empty. |
| Name | The display name of the node and its system name. A long name scrolls inside the cell. The cell shows a dash when the node no longer exists or the user cannot read it. |
| Content type | The label of the primary type of the node in the UI language, and its icon, as the lists of jContent show them. A row of a translation node shows the type of its content node. The cell is empty when the node no longer exists or the user cannot read it. |
| Property | The label and the name of the property, on a property row only. |
| Language | The language of a row on a translation node or an i18n property, in upper case, for example `EN`. Other rows show a globe icon. |
| Action | The action as a chip, for example Created, Modified, Published or Accessed. An unknown action shows as plain text. |
| Locate | A link that opens jContent on the node and selects it, like the Locate action of a jContent search. The header of this column is empty. The link resolves the node by its UUID when the pointer rests on it for 150 ms or when it gets the focus. A page load sends no query. A resolved link holds the jContent URL, and a middle click opens it in a new tab. A deleted node shows a disabled icon. |
| Path | The path of the node at the time of the action. A tooltip shows a long path in full. |
| UUID | The identifier of the node. |
| Message | The workspaces of a publication, for example `default;;live`. |

## Filters

The filter row above the table holds the From and To dates, the User filter, the Path filter and the Action filter. A row must match every filter that is set, and the table returns to page 1 when a filter changes.

- User: type user names separated by commas, such as `root, jdoe`, then press Enter or leave the field. The table keeps the rows of these users only. The icon at the right end of the field opens the user picker of jContent, and the picked users are added to the list. A user that you unselect in the picker leaves the list.
- Path: type a path such as `/sites/digitall/home`, then press Enter or leave the field. The table keeps the rows of this node and of every node below it. The icon at the right end of the field opens the editorial picker of jContent, which lists the pages, the content folders and the content items of the site. The picked node sets the path.

The editorial picker does not list the files, so you type the path of a file or of a folder under `/files`.

## GraphQL API

The module adds the field `siteHistory` to the `JCRNode` type. The field returns the rows of the node and of every node below it:

```graphql
query {
    jcr {
        nodeByPath(path: "/sites/digitall") {
            siteHistory {
                totalCount
                entries(offset: 0, limit: 20) {
                    date
                    action
                    path
                    propertyName
                    language
                    userKey
                    message
                }
            }
        }
    }
}
```

The GraphQL field checks `viewSiteHistory` on the node it is called on. A user without the permission gets an access-denied error and no rows.

### Pagination

- `offset` is 0 or more, and its default is 0. A negative offset returns an error.
- `limit` defaults to 20, and the module clamps it to the range 1 to 100.
- `totalCount` is an exact count of the rows.
- Each SQL query has a timeout of 30 seconds.

### Filter

`totalCount` and `entries` take an optional `filter` argument of type `InputSiteHistoryFilter`. A row must match every field that is set, and a null or empty field matches every row.

| Field | Rows that match |
|---|---|
| `actions` | The action is one of these values. The list holds at most 20 values. |
| `userKeys` | The user name is one of these values. The module drops a blank value and a duplicate, and a list of more than 100 values returns an error. |
| `fromTimestamp` | The date is at or after this time, in milliseconds since epoch. |
| `beforeTimestamp` | The date is before this time, in milliseconds since epoch. |
| `path` | The path is this path or a path below it. A path outside the node returns an error. A path with `[` or `]` returns an error too. |

```graphql
query ($filter: InputSiteHistoryFilter) {
    jcr {
        nodeByPath(path: "/sites/digitall") {
            siteHistory {
                totalCount(filter: $filter)
                entries(limit: 20, filter: $filter) {
                    date
                    action
                    path
                }
            }
        }
    }
}
```

The variables of this query list the published rows of `/sites/digitall/home` since a date:

```json
{"filter": {"actions": ["published"], "fromTimestamp": 1790805600000, "path": "/sites/digitall/home"}}
```

### Sort

`entries` takes an optional `sort` argument of type `InputSiteHistorySort`. A null `sort` lists the newest rows first, and rows with an equal value come newest first in every sort.

| Field | Values |
|---|---|
| `field` | `DATE`, `USER`, `ACTION`, `PATH`, `PROPERTY`, `UUID` or `MESSAGE`. `USER` sorts by user name, and `PROPERTY` sorts by property name. |
| `direction` | `ASC` or `DESC`. |

These variables list the rows of the user names in alphabetical order:

```json
{"sort": {"field": "USER", "direction": "ASC"}}
```

## Limits and database support

The Limits tab lists what the module does not do, and the response times measured on a large history table. The Installation tab lists the supported databases.
