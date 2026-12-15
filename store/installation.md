## Prerequisites

- Jahia 8.2.2.0 or later.
- The modules `default`, `graphql-dxm-provider` 3.4.0 or later, and `jcontent`. Jahia 8.2.2.0 and later releases ship these three modules.
- The module `app-shell` 4.0 or later.

> [!IMPORTANT]
> Jahia 8.2.2 and 8.2.3 ship app-shell 3, so install app-shell 4 before this module. The module does not start on app-shell 3.

### Database support

The module reads the table `jahia_contenthistory` with plain JDBC, and it builds one SQL query for each database vendor.

| Database | Support |
|---|---|
| Derby | First-class. The Jahia Docker image and the Cypress CI use Derby. |
| MariaDB | First-class. |
| MySQL | Best effort. |
| PostgreSQL | Best effort. Each query reads every large object of the path column. |
| Oracle | Best effort. |
| Microsoft SQL Server | Best effort. |

## Install the module

The module installs from the module management screen of Jahia Administration, or by deploying its JAR.

The module stores no data of its own.

## Configure the permissions

A user needs two permissions on the site node, `/sites/<siteKey>`:

| Permission | What it controls |
|---|---|
| `additionalAccordionAccess` | jContent shows the Additional accordion. |
| `viewSiteHistory` | jContent shows the Site history entry, and the GraphQL field returns the rows. |

The module adds the permission `viewSiteHistory` under the `site-admin` permission group. The `site-administrator` role holds `site-admin`, and the module grants `viewSiteHistory` to the `server-administrator` role.

The jContent History tab of a node keeps its own permission, `viewHistoryTab`, so a user with `viewHistoryTab` alone does not see the Site history.

> [!NOTE]
> The module filters no row by ACL. A user with `viewSiteHistory` on the site sees every row of the site, including the rows of a node that the user cannot read.
