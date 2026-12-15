Site History is a Jahia module that lists the content history of a whole site in one paginated table in jContent.

The jContent History tab shows the history of one node. This module reads the same core table, `jahia_contenthistory`, and shows every row whose path is the site path or a path below it. The module stores no data of its own. It is made for the users who hold the permission `viewSiteHistory` on a site.

## Main features

- A **Site history** page in the **Additional** accordion of jContent, with the newest row first.
- 11 columns, among them the date, the user, the node, its content type, the property, the language, the action and the path. You choose the columns to show.
- A sort by the Date, User, Property, Action, Path, UUID or Message column.
- Filters by date range, user, path and action.
- A Locate link that opens jContent on the node of a row.
- A GraphQL field, `siteHistory`, on the `JCRNode` type, with the same filters and sorts.
- A permission of its own, `viewSiteHistory`.

## Requirements

- Jahia 8.2.2.0 or later.
- The modules `default`, `graphql-dxm-provider` 3.4.0 or later, and `jcontent`.
- The module `app-shell` 4.0 or later. Jahia 8.2.2 and 8.2.3 ship app-shell 3, so install app-shell 4 before this module.

## Good to know

- The module filters no row by ACL. A user with `viewSiteHistory` on the site sees every row of the site.
- Jahia records the `default` workspace only, and does not log the actions of the user `system`.
- A count or a sort on a large history table can take several seconds. The Limits tab gives the figures.
