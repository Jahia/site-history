import { graphql, type ResultOf, type VariablesOf } from "../graphql.ts";

export type ColumnIncludes = {
  showDate: boolean;
  showUser: boolean;
  showName: boolean;
  showContentType: boolean;
  showProperty: boolean;
  showLanguage: boolean;
  showAction: boolean;
  showPath: boolean;
  showUuid: boolean;
  showMessage: boolean;
};

export const SITE_HISTORY_QUERY = graphql(`
  query siteHistoryTable(
    $path: String!
    $uiLanguage: String!
    $offset: Int!
    $limit: Int!
    $filter: InputSiteHistoryFilter
    $sort: InputSiteHistorySort
    $showDate: Boolean!
    $showUser: Boolean!
    $showName: Boolean!
    $showContentType: Boolean!
    $showProperty: Boolean!
    $showLanguage: Boolean!
    $showAction: Boolean!
    $showPath: Boolean!
    $showUuid: Boolean!
    $showMessage: Boolean!
  ) {
    jcr {
      nodeByPath(path: $path) {
        uuid
        workspace
        displayName(language: $uiLanguage)
        siteHistory {
          totalCount(filter: $filter)
          entries(offset: $offset, limit: $limit, filter: $filter, sort: $sort) {
            id
            date @include(if: $showDate)
            uuid @include(if: $showUuid)
            path @include(if: $showPath)
            action @include(if: $showAction)
            propertyName @include(if: $showProperty)
            propertyNameDisplay(language: $uiLanguage) @include(if: $showProperty)
            userKey @include(if: $showUser)
            message @include(if: $showMessage)
            language @include(if: $showLanguage)
            nodeExists @include(if: $showName)
            nodeName @include(if: $showName)
            nodeNameDisplay(language: $uiLanguage) @include(if: $showName)
            primaryNodeType @include(if: $showContentType) {
              name
              displayName(language: $uiLanguage)
              icon
            }
            user @include(if: $showUser) {
              username
              firstname
              lastname
              displayName
            }
          }
        }
      }
    }
  }
`);

export type SiteHistoryData = ResultOf<typeof SITE_HISTORY_QUERY>;

export type SiteHistoryVariables = VariablesOf<typeof SITE_HISTORY_QUERY>;

type SiteHistoryEntries = NonNullable<NonNullable<NonNullable<SiteHistoryData["jcr"]["nodeByPath"]>["siteHistory"]>["entries"]>;

// The page query skips the fields of a hidden column, so these fields can be missing.
export type HistoryEntry = NonNullable<SiteHistoryEntries[number]>;

export type HistoryFilterInput = NonNullable<SiteHistoryVariables["filter"]>;

export type HistorySortInput = NonNullable<SiteHistoryVariables["sort"]>;

export type HistorySortField = HistorySortInput["field"];
