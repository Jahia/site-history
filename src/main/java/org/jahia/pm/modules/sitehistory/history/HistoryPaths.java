package org.jahia.pm.modules.sitehistory.history;

import java.util.Arrays;
import java.util.List;

/**
 * Path logic of the history table: the LIKE patterns of a scope, and the language of a row.
 */
public final class HistoryPaths {

    public static final char LIKE_ESCAPE = '!';

    private static final String TRANSLATION_PREFIX = "j:translation_";

    /**
     * The LIKE pattern of a path with a {@code j:translation_<lang>} segment. A row shared by all languages does not
     * match it.
     */
    public static final String TRANSLATED_PATTERN = "%/" + escapeLike(TRANSLATION_PREFIX) + "_%";

    private HistoryPaths() {
    }

    /**
     * Escapes the LIKE wildcards {@code %} and {@code _}, and the escape character itself.
     */
    public static String escapeLike(String value) {
        StringBuilder escaped = new StringBuilder(value.length() + 8);
        for (char c : value.toCharArray()) {
            if (c == LIKE_ESCAPE || c == '%' || c == '_') {
                escaped.append(LIKE_ESCAPE);
            }
            escaped.append(c);
        }
        return escaped.toString();
    }

    /**
     * @return the two LIKE patterns of a scope, in bind order: the exact node path, then every path below it
     */
    public static List<String> likePatterns(String nodePath) {
        String below = nodePath.endsWith("/") ? nodePath : nodePath + "/";
        return Arrays.asList(escapeLike(nodePath), escapeLike(below) + "%");
    }

    /**
     * A translation node has no child node, so a path holds one {@code j:translation_<lang>} segment at most: at its
     * end for the translation node, or before the last segment for a property of it.
     *
     * @return the two LIKE patterns of the rows of a language, in bind order: the path ends with its
     * {@code j:translation_<lang>} segment, then the path holds that segment before another one
     */
    public static List<String> languagePatterns(String language) {
        String segment = "%/" + escapeLike(TRANSLATION_PREFIX + language);
        return Arrays.asList(segment, segment + "/%");
    }

    /**
     * @return the language of the {@code j:translation_<lang>} segment of the path, or {@code null} when it has none
     */
    public static String languageOf(String path) {
        if (path == null) {
            return null;
        }
        String language = null;
        for (String segment : path.split("/")) {
            if (segment.startsWith(TRANSLATION_PREFIX) && segment.length() > TRANSLATION_PREFIX.length()) {
                language = segment.substring(TRANSLATION_PREFIX.length());
            }
        }
        return language;
    }
}
