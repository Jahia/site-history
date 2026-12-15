import { graphql, type ResultOf, type VariablesOf } from "../graphql.ts";

export const SITE_LANGUAGES_QUERY = graphql(`
  query siteHistoryLanguages($path: String!, $uiLanguage: String!) {
    jcr {
      nodeByPath(path: $path) {
        uuid
        workspace
        site {
          uuid
          workspace
          languages {
            language
            displayName(language: $uiLanguage)
          }
        }
      }
    }
  }
`);

export type SiteLanguagesData = ResultOf<typeof SITE_LANGUAGES_QUERY>;

export type SiteLanguagesVariables = VariablesOf<typeof SITE_LANGUAGES_QUERY>;
