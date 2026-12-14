package org.jahia.pm.modules.sitehistory.history;

/**
 * The column and the direction of the order of the history rows.
 */
public final class HistorySort {

    /**
     * An attribute of {@link HistoryEntry} that the rows can be sorted by.
     */
    public enum Field {
        DATE("date"),
        USER("userKey"),
        ACTION("action"),
        PATH("path"),
        PROPERTY("propertyName"),
        UUID("uuid"),
        MESSAGE("message");

        private final String attribute;

        Field(String attribute) {
            this.attribute = attribute;
        }

        String getAttribute() {
            return attribute;
        }
    }

    public static final HistorySort NEWEST_FIRST = new HistorySort(Field.DATE, true);

    private final Field field;
    private final boolean descending;

    public HistorySort(Field field, boolean descending) {
        this.field = field;
        this.descending = descending;
    }

    public Field getField() {
        return field;
    }

    public boolean isDescending() {
        return descending;
    }
}
