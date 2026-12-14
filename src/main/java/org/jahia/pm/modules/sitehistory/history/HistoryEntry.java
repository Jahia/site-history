package org.jahia.pm.modules.sitehistory.history;

import jakarta.persistence.Cacheable;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Lob;
import jakarta.persistence.Table;
import org.eclipse.persistence.annotations.ReadOnly;

/**
 * A row of the core table {@code jahia_contenthistory}, read only. Core owns the table and writes its rows.
 */
@Entity
@ReadOnly
@Cacheable(false)
@Table(name = "jahia_contenthistory")
public class HistoryEntry {

    @Id
    @Column(name = "id", length = 32)
    private String id;

    @Column(name = "entry_date")
    private Long date;

    @Column(name = "uuid", length = 36)
    private String uuid;

    @Column(name = "property_name", length = 50)
    private String propertyName;

    @Lob
    @Column(name = "entry_path")
    private String path;

    @Column(name = "entry_action")
    private String action;

    @Column(name = "user_key")
    private String userKey;

    @Column(name = "message")
    private String message;

    protected HistoryEntry() {
    }
}
