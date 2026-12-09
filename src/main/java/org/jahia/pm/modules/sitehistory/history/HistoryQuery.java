package org.jahia.pm.modules.sitehistory.history;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * The text of a JPQL statement and the values of its named parameters.
 */
public final class HistoryQuery {

    private final String text;
    private final Map<String, Object> parameters;

    HistoryQuery(String text, Map<String, Object> parameters) {
        this.text = text;
        this.parameters = new LinkedHashMap<>(parameters);
    }

    public String getText() {
        return text;
    }

    /**
     * @return the parameter values by name, in the order of their first use in the text
     */
    public Map<String, Object> getParameters() {
        return parameters;
    }
}
