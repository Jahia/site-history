package org.jahia.pm.modules.sitehistory.history;

import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.stream.Collectors;

/**
 * A validated filter of the history rows: a path in the scope, at most 20 actions, at most 100 user keys, a date
 * range, and at most 100 languages with or without the rows shared by all languages.
 */
public final class HistoryFilter {

    private static final int MAX_ACTIONS = 20;
    private static final int MAX_USER_KEYS = 100;
    private static final int MAX_LANGUAGES = 100;

    private final String path;
    private final List<String> actions;
    private final List<String> userKeys;
    private final Long fromTimestamp;
    private final Long beforeTimestamp;
    private final List<String> languages;
    private final boolean sharedByAllLanguages;

    private HistoryFilter(String path, List<String> actions, List<String> userKeys, Long fromTimestamp,
            Long beforeTimestamp, List<String> languages, boolean sharedByAllLanguages) {
        this.path = path;
        this.actions = actions;
        this.userKeys = userKeys;
        this.fromTimestamp = fromTimestamp;
        this.beforeTimestamp = beforeTimestamp;
        this.languages = languages;
        this.sharedByAllLanguages = sharedByAllLanguages;
    }

    /**
     * @param scopePath       the path of the node whose history is read
     * @param path            the scope or a path below it, {@code null} or blank for the scope; trailing slashes are removed
     * @param actions         the actions to keep, {@code null} or empty for every action; null and blank values are dropped
     * @param userKeys        the user keys to keep, {@code null} or empty for every user; null and blank values and
     *                        duplicates are dropped
     * @param fromTimestamp   the start date, inclusive, in milliseconds since epoch, {@code null} for no start
     * @param beforeTimestamp the end date, exclusive, in milliseconds since epoch, {@code null} for no end
     * @throws IllegalArgumentException when more than 20 actions or more than 100 user keys remain, or when the path
     *                                  is outside the scope or holds {@code [} or {@code ]}
     */
    public static HistoryFilter of(String scopePath, String path, List<String> actions, List<String> userKeys,
            Long fromTimestamp, Long beforeTimestamp) {
        return new HistoryFilter(effectivePath(scopePath, path), validActions(actions), validUserKeys(userKeys),
                fromTimestamp, beforeTimestamp, Collections.emptyList(), false);
    }

    /**
     * A row matches when its language is one of the languages, or when it is shared by all languages and
     * {@code sharedByAllLanguages} is true. With no language and {@code sharedByAllLanguages} false, every row matches.
     *
     * @param languages            the languages to keep, {@code null} or empty for none; null and blank values and
     *                             duplicates are dropped
     * @param sharedByAllLanguages whether to keep the rows shared by all languages, whose path has no
     *                             {@code j:translation_<lang>} segment
     * @return a copy of this filter with these languages
     * @throws IllegalArgumentException when more than 100 languages remain
     */
    public HistoryFilter withLanguages(List<String> languages, boolean sharedByAllLanguages) {
        return new HistoryFilter(path, actions, userKeys, fromTimestamp, beforeTimestamp, validLanguages(languages),
                sharedByAllLanguages);
    }

    private static String effectivePath(String scopePath, String path) {
        if (path == null || path.isBlank()) {
            return scopePath;
        }
        String withoutTrailingSlashes = path.replaceAll("[\\s/]+$", "").trim();
        String normalized = withoutTrailingSlashes.isEmpty() ? "/" : withoutTrailingSlashes;
        String prefix = scopePath.endsWith("/") ? scopePath : scopePath + "/";
        if (!normalized.equals(scopePath) && !normalized.startsWith(prefix)) {
            throw new IllegalArgumentException("path must be " + scopePath + " or a path below it, got " + normalized);
        }
        if (normalized.indexOf('[') >= 0 || normalized.indexOf(']') >= 0) {
            throw new IllegalArgumentException("path must not contain [ or ], got " + normalized);
        }
        return normalized;
    }

    private static List<String> validActions(List<String> actions) {
        if (actions == null) {
            return Collections.emptyList();
        }
        List<String> valid = actions.stream()
                .filter(action -> action != null && !action.isBlank())
                .collect(Collectors.toUnmodifiableList());
        if (valid.size() > MAX_ACTIONS) {
            throw new IllegalArgumentException("actions must hold at most " + MAX_ACTIONS + " values, got " + valid.size());
        }
        return valid;
    }

    // Oracle reads '' as NULL, so a blank key would match no row there and the rows with an empty key elsewhere.
    private static List<String> validUserKeys(List<String> userKeys) {
        if (userKeys == null) {
            return Collections.emptyList();
        }
        List<String> valid = List.copyOf(userKeys.stream()
                .filter(userKey -> userKey != null && !userKey.isBlank())
                .collect(Collectors.toCollection(LinkedHashSet::new)));
        if (valid.size() > MAX_USER_KEYS) {
            throw new IllegalArgumentException("userKeys must hold at most " + MAX_USER_KEYS + " values, got " + valid.size());
        }
        return valid;
    }

    private static List<String> validLanguages(List<String> languages) {
        if (languages == null) {
            return Collections.emptyList();
        }
        List<String> valid = List.copyOf(languages.stream()
                .filter(language -> language != null && !language.isBlank())
                .collect(Collectors.toCollection(LinkedHashSet::new)));
        if (valid.size() > MAX_LANGUAGES) {
            throw new IllegalArgumentException("languages must hold at most " + MAX_LANGUAGES + " values, got " + valid.size());
        }
        return valid;
    }

    /**
     * @return the scope, or the path below it that the filter keeps
     */
    public String getPath() {
        return path;
    }

    /**
     * @return the actions to keep, empty for every action
     */
    public List<String> getActions() {
        return actions;
    }

    /**
     * @return the user keys to keep, without duplicates and in the order of the input, empty for every user
     */
    public List<String> getUserKeys() {
        return userKeys;
    }

    public Long getFromTimestamp() {
        return fromTimestamp;
    }

    public Long getBeforeTimestamp() {
        return beforeTimestamp;
    }

    /**
     * @return the languages to keep, without duplicates and in the order of the input
     */
    public List<String> getLanguages() {
        return languages;
    }

    /**
     * @return whether the filter keeps the rows shared by all languages
     */
    public boolean isSharedByAllLanguages() {
        return sharedByAllLanguages;
    }

    /**
     * @return whether the filter drops some rows by their language: with no language and no shared row, it keeps every row
     */
    public boolean hasLanguageCondition() {
        return sharedByAllLanguages || !languages.isEmpty();
    }
}
