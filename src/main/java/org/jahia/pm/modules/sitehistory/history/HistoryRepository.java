package org.jahia.pm.modules.sitehistory.history;

import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import jakarta.persistence.Query;
import jakarta.persistence.TypedQuery;
import org.eclipse.persistence.config.PersistenceUnitProperties;
import org.eclipse.persistence.jpa.PersistenceProvider;
import org.jahia.utils.DatabaseUtils;
import org.osgi.service.component.annotations.Activate;
import org.osgi.service.component.annotations.Component;
import org.osgi.service.component.annotations.Deactivate;
import org.osgi.service.component.annotations.Reference;

import javax.sql.DataSource;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Reads the rows of {@code jahia_contenthistory} that match a {@link HistoryFilter}, through JPA on the Jahia data
 * source.
 */
@Component(service = HistoryRepository.class)
public class HistoryRepository {

    static final String PERSISTENCE_UNIT = "site-history";
    private static final int QUERY_TIMEOUT_MILLISECONDS = 30_000;

    @Reference(target = "(osgi.jndi.service.name=jdbc/jahia)")
    private DataSource dataSource;

    private EntityManagerFactory entityManagerFactory;
    private HistoryDialect dialect;

    public HistoryRepository() {
    }

    HistoryRepository(EntityManagerFactory entityManagerFactory, HistoryDialect dialect) {
        this.entityManagerFactory = entityManagerFactory;
        this.dialect = dialect;
    }

    @Activate
    void activate() {
        dialect = HistoryDialect.forDatabaseType(DatabaseUtils.getDatabaseType());
        entityManagerFactory = createEntityManagerFactory(dataSource, getClass().getClassLoader());
    }

    @Deactivate
    void deactivate() {
        if (entityManagerFactory != null) {
            entityManagerFactory.close();
            entityManagerFactory = null;
        }
    }

    /**
     * @return a factory of the persistence unit {@value #PERSISTENCE_UNIT} on the data source; the class loader finds
     * the entity and {@code META-INF/persistence.xml}
     */
    static EntityManagerFactory createEntityManagerFactory(DataSource dataSource, ClassLoader classLoader) {
        Map<String, Object> properties = new HashMap<>();
        properties.put(PersistenceUnitProperties.NON_JTA_DATASOURCE, dataSource);
        properties.put(PersistenceUnitProperties.CLASSLOADER, classLoader);
        return new PersistenceProvider().createEntityManagerFactory(PERSISTENCE_UNIT, properties);
    }

    public long count(HistoryFilter filter) {
        HistoryQuery jpql = dialect.countQuery(filter);
        EntityManager entityManager = entityManagerFactory.createEntityManager();
        try {
            TypedQuery<Long> query = entityManager.createQuery(jpql.getText(), Long.class);
            bind(query, jpql);
            return query.getSingleResult();
        } finally {
            entityManager.close();
        }
    }

    /**
     * @return the rows of the page, in the order of the sort
     */
    public List<HistoryRow> page(HistoryFilter filter, HistorySort sort, HistoryPage page) {
        HistoryQuery jpql = dialect.pageQuery(filter, sort);
        EntityManager entityManager = entityManagerFactory.createEntityManager();
        try {
            TypedQuery<HistoryRow> query = entityManager.createQuery(jpql.getText(), HistoryRow.class);
            bind(query, jpql);
            query.setFirstResult(page.getOffset());
            query.setMaxResults(page.getLimit());
            return query.getResultList();
        } finally {
            entityManager.close();
        }
    }

    private static void bind(Query query, HistoryQuery jpql) {
        query.setHint("jakarta.persistence.query.timeout", QUERY_TIMEOUT_MILLISECONDS);
        jpql.getParameters().forEach(query::setParameter);
    }
}
