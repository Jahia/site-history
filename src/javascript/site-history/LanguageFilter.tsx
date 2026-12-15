import { useQuery } from "@apollo/client";
import { CheckboxChecked, CheckboxUnchecked, MenuItem } from "@jahia/moonstone";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { NAMESPACE } from "../i18n.ts";
import { FilterChip, type ChipState } from "./FilterChip.tsx";
import { SHARED_BY_ALL_LANGUAGES } from "./filters.ts";
import {
  SITE_LANGUAGES_QUERY,
  type SiteLanguagesData,
  type SiteLanguagesVariables,
} from "./siteLanguages.gql.ts";

type LanguageOption = Readonly<{ value: string; label: string }>;

// The server names a language in lower case in some UI languages, such as "français".
const capitalize = (name: string, locale: string): string =>
  name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);

/** The languages of the site, by name in the UI language, then the value of the rows shared by all languages. */
const useLanguageOptions = (sitePath: string, locale: string): LanguageOption[] => {
  const { t } = useTranslation(NAMESPACE);
  const { data } = useQuery<SiteLanguagesData, SiteLanguagesVariables>(SITE_LANGUAGES_QUERY, {
    variables: { path: sitePath, uiLanguage: locale },
    client: globalThis.jahia?.apolloClient,
  });
  const siteLanguages = data?.jcr?.nodeByPath?.site?.languages;
  return useMemo(() => {
    const languages = (siteLanguages ?? [])
      .flatMap((siteLanguage) =>
        siteLanguage?.language
          ? [{ code: siteLanguage.language, name: siteLanguage.displayName }]
          : [],
      )
      .map(({ code, name }) => ({ value: code, label: name ? capitalize(name, locale) : code }))
      .sort((a, b) => a.label.localeCompare(b.label, locale));
    return [
      ...languages,
      { value: SHARED_BY_ALL_LANGUAGES, label: t("siteHistory.filters.sharedByAllLanguages") },
    ];
  }, [siteLanguages, locale, t]);
};

/** The languages with the value added, or without it when they hold it. */
const toggled = (languages: string[], value: string): string[] =>
  languages.includes(value)
    ? languages.filter((language) => language !== value)
    : [...languages, value];

type LanguageFilterProps = ChipState &
  Readonly<{
    /** The picked languages. {@link SHARED_BY_ALL_LANGUAGES} stands for the rows shared by all languages. */
    languages: string[];
    sitePath: string;
    locale: string;
    onChange: (languages: string[]) => void;
  }>;

export const LanguageFilter = ({
  languages,
  sitePath,
  locale,
  onChange,
  ...chip
}: LanguageFilterProps) => {
  const { t } = useTranslation(NAMESPACE);
  const options = useLanguageOptions(sitePath, locale);
  const value = options
    .filter((option) => languages.includes(option.value))
    .map((option) => option.label)
    .join(", ");

  // A filter change returns the table to page 1, so the same languages in another order change nothing.
  const apply = (draft: string[]) => {
    if (
      draft.length !== languages.length ||
      draft.some((language) => !languages.includes(language))
    ) {
      onChange(draft);
    }
  };

  return (
    <FilterChip
      {...chip}
      id="language"
      name={t("siteHistory.columns.language")}
      value={value}
      initialDraft={languages}
      onApply={apply}
      onClear={() => onChange([])}
    >
      {({ draft, setDraft }) =>
        options.map((option) => {
          const isChecked = draft.includes(option.value);
          const toggle = () => setDraft((old) => toggled(old, option.value));
          return (
            <MenuItem
              key={option.value}
              role="menuitemcheckbox"
              aria-checked={isChecked}
              tabIndex={0}
              label={option.label}
              iconStart={isChecked ? <CheckboxChecked color="blue" /> : <CheckboxUnchecked />}
              data-sel-role="filter-language"
              data-sel-language={option.value}
              onClick={toggle}
              onKeyUp={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  toggle();
                }
              }}
            />
          );
        })
      }
    </FilterChip>
  );
};
