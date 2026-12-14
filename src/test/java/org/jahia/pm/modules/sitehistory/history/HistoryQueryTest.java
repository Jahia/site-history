package org.jahia.pm.modules.sitehistory.history;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

import static java.util.Arrays.asList;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.params.provider.Arguments.arguments;

class HistoryQueryTest {

    private static final String SCOPE = "/sites/sh_1";
    private static final String SHOWN_PROPERTY =
            "(h.propertyName IS NULL OR h.propertyName NOT IN ('j:lastPublished', 'j:lastPublishedBy'))";
    private static final String POSTGRESQL_PATH = "SQL('convert_from(lo_get(?), ''UTF8'')', h.path)";

    static Stream<Arguments> dialects() {
        return Stream.of(
                arguments(HistoryDialect.MYSQL, "h.path",
                        "SQL('? LIKE BINARY ? ESCAPE ''!''', h.path, :node)", "SQL('? LIKE BINARY ? ESCAPE ''!''', h.path, :below)"),
                arguments(HistoryDialect.DERBY, "h.path", "h.path LIKE :node ESCAPE '!'", "h.path LIKE :below ESCAPE '!'"),
                arguments(HistoryDialect.POSTGRESQL, POSTGRESQL_PATH,
                        POSTGRESQL_PATH + " LIKE :node ESCAPE '!'", POSTGRESQL_PATH + " LIKE :below ESCAPE '!'"),
                arguments(HistoryDialect.ORACLE, "h.path", "h.path LIKE :node ESCAPE '!'", "h.path LIKE :below ESCAPE '!'"),
                arguments(HistoryDialect.MSSQL, "h.path",
                        "SQL('? COLLATE Latin1_General_BIN LIKE ? ESCAPE ''!''', h.path, :node)",
                        "SQL('? COLLATE Latin1_General_BIN LIKE ? ESCAPE ''!''', h.path, :below)"));
    }

    @ParameterizedTest
    @MethodSource("dialects")
    void dialectWritesTheJpqlOfItsVendor(HistoryDialect dialect, String path, String nodeLike, String belowLike) {
        HistoryFilter noFilter = HistoryFilter.of(SCOPE, null, null, null, null, null);
        String where = " WHERE (" + nodeLike + " OR " + belowLike + ") AND " + SHOWN_PROPERTY;

        HistoryQuery count = dialect.countQuery(noFilter);
        assertEquals("SELECT COUNT(h) FROM HistoryEntry h" + where, count.getText());
        assertEquals(scopeParameters("/sites/sh!_1"), count.getParameters());

        HistoryQuery page = dialect.pageQuery(noFilter, HistorySort.NEWEST_FIRST);
        assertEquals("SELECT NEW " + HistoryRow.class.getName() + "(h.id, h.date, h.uuid, h.propertyName, " + path
                + ", h.action, h.userKey, h.message) FROM HistoryEntry h" + where + " ORDER BY h.date DESC, h.id DESC", page.getText());
        assertEquals(scopeParameters("/sites/sh!_1"), page.getParameters());

        HistoryFilter everyFilter = HistoryFilter.of(SCOPE, "/sites/sh_1/contents", asList("created", "", null, "published"),
                asList("root", "sh-author"), 1790805600000L, 1792101600000L);
        HistoryQuery filteredCount = dialect.countQuery(everyFilter);
        assertEquals("SELECT COUNT(h) FROM HistoryEntry h" + where
                + " AND h.action IN :actions AND h.userKey IN :userKeys AND h.date >= :from AND h.date < :before",
                filteredCount.getText());
        Map<String, Object> parameters = scopeParameters("/sites/sh!_1/contents");
        parameters.put("actions", asList("created", "published"));
        parameters.put("userKeys", asList("root", "sh-author"));
        parameters.put("from", 1790805600000L);
        parameters.put("before", 1792101600000L);
        assertEquals(parameters, filteredCount.getParameters());
    }

    static Stream<Arguments> sorts() {
        return Stream.of(
                arguments(HistorySort.Field.DATE, false, "h.date ASC, h.id ASC"),
                arguments(HistorySort.Field.DATE, true, "h.date DESC, h.id DESC"),
                arguments(HistorySort.Field.USER, false, "h.userKey ASC, h.date DESC, h.id DESC"),
                arguments(HistorySort.Field.ACTION, true, "h.action DESC, h.date DESC, h.id DESC"),
                arguments(HistorySort.Field.PROPERTY, false, "h.propertyName ASC, h.date DESC, h.id DESC"),
                arguments(HistorySort.Field.UUID, true, "h.uuid DESC, h.date DESC, h.id DESC"),
                arguments(HistorySort.Field.MESSAGE, false, "h.message ASC, h.date DESC, h.id DESC"));
    }

    @ParameterizedTest
    @MethodSource("sorts")
    void sortOrdersByItsAttributeThenNewestFirst(HistorySort.Field field, boolean descending, String orderBy) {
        HistoryQuery page = HistoryDialect.MYSQL.pageQuery(HistoryFilter.of(SCOPE, null, null, null, null, null),
                new HistorySort(field, descending));
        assertTrue(page.getText().endsWith(" ORDER BY " + orderBy), page.getText());
    }

    static Stream<Arguments> pathSorts() {
        return Stream.of(
                arguments(HistoryDialect.MYSQL, "h.path"),
                arguments(HistoryDialect.DERBY, "SQL('CAST(? AS VARCHAR(32672))', h.path)"),
                arguments(HistoryDialect.POSTGRESQL, POSTGRESQL_PATH),
                arguments(HistoryDialect.ORACLE, "SQL('DBMS_LOB.SUBSTR(?, 1000, 1)', h.path)"),
                arguments(HistoryDialect.MSSQL, "h.path"));
    }

    @ParameterizedTest
    @MethodSource("pathSorts")
    void pathSortUsesAnExpressionThatTheDatabaseCanSort(HistoryDialect dialect, String pathSort) {
        HistoryQuery page = dialect.pageQuery(HistoryFilter.of(SCOPE, null, null, null, null, null),
                new HistorySort(HistorySort.Field.PATH, false));
        assertTrue(page.getText().endsWith(" ORDER BY " + pathSort + " ASC, h.date DESC, h.id DESC"), page.getText());
    }

    @Test
    void pathFilterReplacesTheScope() {
        assertEquals(scopeParameters("/sites/sh!_1/contents/a!_b"),
                HistoryDialect.DERBY.where(HistoryFilter.of(SCOPE, "/sites/sh_1/contents/a_b//", null, null, null, null)).getParameters());
        assertEquals(scopeParameters("/sites/sh!_1"),
                HistoryDialect.DERBY.where(HistoryFilter.of("/", SCOPE, null, null, null, null)).getParameters());
    }

    @Test
    void userFilterDropsBlankKeysAndDuplicates() {
        assertEquals(asList("root", "sh-author"), userWhere(asList("root", "", null, "  ", "sh-author")).getParameters().get("userKeys"));
        assertEquals(asList("sh-author", "root"), userWhere(asList("sh-author", "root", "sh-author")).getParameters().get("userKeys"));
        HistoryQuery blankKeysOnly = userWhere(asList("", null, " "));
        assertEquals(userWhere(null).getText(), blankKeysOnly.getText());
        assertEquals(scopeParameters("/sites/sh!_1"), blankKeysOnly.getParameters());
    }

    @Test
    void escapeLikeEscapesTheWildcardsAndTheEscapeCharacter() {
        assertEquals("/sites/sh!_1", HistoryPaths.escapeLike("/sites/sh_1"));
        assertEquals("100!%", HistoryPaths.escapeLike("100%"));
        assertEquals("a!!b", HistoryPaths.escapeLike("a!b"));
    }

    @Test
    void likePatternsAreTheEscapedPathAndThePathsBelowIt() {
        assertEquals(asList("/sites/sh!_1", "/sites/sh!_1/%"), HistoryPaths.likePatterns("/sites/sh_1"));
    }

    private static HistoryQuery userWhere(List<String> userKeys) {
        return HistoryDialect.DERBY.where(HistoryFilter.of(SCOPE, null, null, userKeys, null, null));
    }

    private static Map<String, Object> scopeParameters(String escapedPath) {
        Map<String, Object> parameters = new LinkedHashMap<>();
        parameters.put("node", escapedPath);
        parameters.put("below", escapedPath + "/%");
        return parameters;
    }
}
