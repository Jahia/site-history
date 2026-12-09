package org.jahia.pm.modules.sitehistory.history;

import org.jahia.utils.DatabaseUtils.DatabaseType;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The JPQL of the history queries for one database vendor. EclipseLink {@code SQL('...')} carries the vendor SQL
 * that JPQL cannot express; each {@code ?} in it takes the next argument.
 */
public enum HistoryDialect {

    MYSQL(Jpql.PATH, Jpql.PATH, "SQL('? LIKE BINARY ? ESCAPE ''" + HistoryPaths.LIKE_ESCAPE + "''', %s, %s)"),
    // Derby and Oracle store the path as a CLOB, and neither database sorts a CLOB.
    DERBY(Jpql.PATH, "SQL('CAST(? AS VARCHAR(32672))', " + Jpql.PATH + ")", Jpql.LIKE),
    // PostgreSQL stores the path as a large object, and the column holds its oid.
    POSTGRESQL(Jpql.POSTGRESQL_PATH, Jpql.POSTGRESQL_PATH, Jpql.LIKE),
    ORACLE(Jpql.PATH, "SQL('DBMS_LOB.SUBSTR(?, 1000, 1)', " + Jpql.PATH + ")", Jpql.LIKE),
    MSSQL(Jpql.PATH, Jpql.PATH, "SQL('? COLLATE Latin1_General_BIN LIKE ? ESCAPE ''" + HistoryPaths.LIKE_ESCAPE + "''', %s, %s)");

    private static final class Jpql {
        static final String PATH = "h.path";
        static final String POSTGRESQL_PATH = "SQL('convert_from(lo_get(?), ''UTF8'')', " + PATH + ")";
        static final String LIKE = "%s LIKE %s ESCAPE '" + HistoryPaths.LIKE_ESCAPE + "'";

        private Jpql() {
        }
    }

    private static final String ENTITY = "HistoryEntry h";
    private static final String ROW = HistoryRow.class.getName();
    // NOT IN alone drops the rows without a property, such as the published rows.
    private static final String SHOWN_PROPERTY_CONDITION =
            "(h.propertyName IS NULL OR h.propertyName NOT IN ('j:lastPublished', 'j:lastPublishedBy'))";

    private final String pathExpression;
    private final String pathSortExpression;
    private final String likeTemplate;

    HistoryDialect(String pathExpression, String pathSortExpression, String likeTemplate) {
        this.pathExpression = pathExpression;
        this.pathSortExpression = pathSortExpression;
        this.likeTemplate = likeTemplate;
    }

    public static HistoryDialect forDatabaseType(DatabaseType databaseType) {
        switch (databaseType) {
            case mysql:
            case mariadb:
                return MYSQL;
            case derby:
                return DERBY;
            case postgresql:
                return POSTGRESQL;
            case oracle:
                return ORACLE;
            case mssql:
                return MSSQL;
            default:
                throw new IllegalArgumentException("Unsupported database type: " + databaseType);
        }
    }

    /**
     * @return the count query of the rows that match the filter
     */
    public HistoryQuery countQuery(HistoryFilter filter) {
        HistoryQuery where = where(filter);
        return new HistoryQuery("SELECT COUNT(h) FROM " + ENTITY + " WHERE " + where.getText(), where.getParameters());
    }

    /**
     * @return the query of the rows that match the filter, in the order of the sort; rows with an equal value come
     * newest first. The caller sets the offset and the limit of the page on the query.
     */
    public HistoryQuery pageQuery(HistoryFilter filter, HistorySort sort) {
        HistoryQuery where = where(filter);
        String text = "SELECT NEW " + ROW + "(h.id, h.date, h.uuid, h.propertyName, " + pathExpression
                + ", h.action, h.userKey, h.message)"
                + " FROM " + ENTITY
                + " WHERE " + where.getText()
                + " ORDER BY " + orderBy(sort);
        return new HistoryQuery(text, where.getParameters());
    }

    private String orderBy(HistorySort sort) {
        String direction = sort.isDescending() ? " DESC" : " ASC";
        HistorySort.Field field = sort.getField();
        if (field == HistorySort.Field.DATE) {
            return "h.date" + direction + ", h.id" + direction;
        }
        String attribute = field == HistorySort.Field.PATH ? pathSortExpression : "h." + field.getAttribute();
        return attribute + direction + ", h.date DESC, h.id DESC";
    }

    /**
     * @return the condition of the filter, without the {@code WHERE} keyword
     */
    HistoryQuery where(HistoryFilter filter) {
        Map<String, Object> parameters = new LinkedHashMap<>();
        List<String> patterns = HistoryPaths.likePatterns(filter.getPath());
        parameters.put("node", patterns.get(0));
        parameters.put("below", patterns.get(1));
        List<String> conditions = new ArrayList<>();
        conditions.add("(" + like(":node") + " OR " + like(":below") + ")");
        conditions.add(SHOWN_PROPERTY_CONDITION);
        if (!filter.getActions().isEmpty()) {
            conditions.add("h.action IN :actions");
            parameters.put("actions", filter.getActions());
        }
        if (!filter.getUserKeys().isEmpty()) {
            conditions.add("h.userKey IN :userKeys");
            parameters.put("userKeys", filter.getUserKeys());
        }
        if (filter.getFromTimestamp() != null) {
            conditions.add("h.date >= :from");
            parameters.put("from", filter.getFromTimestamp());
        }
        if (filter.getBeforeTimestamp() != null) {
            conditions.add("h.date < :before");
            parameters.put("before", filter.getBeforeTimestamp());
        }
        return new HistoryQuery(String.join(" AND ", conditions), parameters);
    }

    private String like(String parameter) {
        return String.format(likeTemplate, pathExpression, parameter);
    }
}
