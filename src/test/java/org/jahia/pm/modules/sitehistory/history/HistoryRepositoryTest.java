package org.jahia.pm.modules.sitehistory.history;

import jakarta.persistence.EntityManagerFactory;
import org.apache.derby.jdbc.EmbeddedDataSource;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static java.util.Arrays.asList;
import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * Runs the queries of the Derby dialect through EclipseLink on an in-memory Derby, whose path column is a CLOB as in
 * a Jahia on Derby.
 */
class HistoryRepositoryTest {

    private static final String SCOPE = "/sites/sh_1";

    private static EntityManagerFactory entityManagerFactory;
    private static HistoryRepository repository;

    @BeforeAll
    static void createTable() throws SQLException {
        EmbeddedDataSource dataSource = new EmbeddedDataSource();
        dataSource.setDatabaseName("memory:sitehistory");
        dataSource.setCreateDatabase("create");
        try (Connection connection = dataSource.getConnection(); Statement statement = connection.createStatement()) {
            statement.execute("CREATE TABLE jahia_contenthistory (id VARCHAR(32) NOT NULL PRIMARY KEY, entry_date BIGINT,"
                    + " uuid VARCHAR(36), property_name VARCHAR(50), entry_path CLOB, entry_action VARCHAR(255),"
                    + " user_key VARCHAR(255), message VARCHAR(255))");
            insert(connection, "r1", 1000L, "/sites/sh_1", null, "created", "root");
            insert(connection, "r2", 2000L, "/sites/sh_1/home", null, "added", "sh-author");
            insert(connection, "r3", 3000L, "/sites/sh_1/home/j:translation_en/jcr:title", "jcr:title", "changed", "sh-author");
            insert(connection, "r4", 4000L, "/sites/sh_1/home/j:lastPublished", "j:lastPublished", "changed", "root");
            insert(connection, "r5", 5000L, "/sites/sh_10/home", null, "added", "root");
            insert(connection, "r6", 6000L, "/sites/shx1/home", null, "added", "root");
            insert(connection, "r7", 7000L, "/sites/sh_1/a_b", null, "published", "root");
            insert(connection, "r8", 8000L, "/sites/sh_1/aXb", null, "published", "root");
        }
        entityManagerFactory = HistoryRepository.createEntityManagerFactory(dataSource, HistoryRepositoryTest.class.getClassLoader());
        repository = new HistoryRepository(entityManagerFactory, HistoryDialect.DERBY);
    }

    @AfterAll
    static void close() {
        entityManagerFactory.close();
    }

    @Test
    void scopeKeepsTheNodeAndThePathsBelowItButNotItsSiblings() {
        HistoryFilter scope = filter(null, null, null);
        assertEquals(5, repository.count(scope));
        assertEquals(asList("r8", "r7", "r3", "r2", "r1"), ids(scope, HistorySort.NEWEST_FIRST, HistoryPage.of(0, 100)));
    }

    @Test
    void underscoreInThePathIsNoWildcard() {
        assertEquals(asList("r7"), ids(filter("/sites/sh_1/a_b", null, null), HistorySort.NEWEST_FIRST, HistoryPage.of(0, 100)));
    }

    @Test
    void actionsAndUsersFilterTheRows() {
        assertEquals(asList("r3", "r2"), ids(filter(null, asList("added", "changed"), asList("sh-author")),
                HistorySort.NEWEST_FIRST, HistoryPage.of(0, 100)));
    }

    @Test
    void dateRangeKeepsTheStartAndDropsTheEnd() {
        HistoryFilter range = HistoryFilter.of(SCOPE, null, null, null, 2000L, 7000L);
        assertEquals(asList("r3", "r2"), ids(range, HistorySort.NEWEST_FIRST, HistoryPage.of(0, 100)));
    }

    @Test
    void pageSkipsTheOffsetAndStopsAtTheLimit() {
        assertEquals(asList("r7", "r3"), ids(filter(null, null, null), HistorySort.NEWEST_FIRST, HistoryPage.of(1, 2)));
    }

    @Test
    void pathSortReadsTheClobAndOrdersIt() {
        List<HistoryRow> rows = repository.page(filter(null, null, null), new HistorySort(HistorySort.Field.PATH, false),
                HistoryPage.of(0, 100));
        assertEquals(asList("/sites/sh_1", "/sites/sh_1/aXb", "/sites/sh_1/a_b", "/sites/sh_1/home",
                "/sites/sh_1/home/j:translation_en/jcr:title"), rows.stream().map(HistoryRow::getPath).collect(Collectors.toList()));
        HistoryRow title = rows.get(4);
        assertEquals(3000L, title.getDate());
        assertEquals("jcr:title", title.getPropertyName());
        assertEquals("changed", title.getAction());
        assertEquals("sh-author", title.getUserKey());
        assertEquals("uuid-r3", title.getUuid());
        assertEquals("message r3", title.getMessage());
    }

    @Test
    void concurrentReadsShareNoEntityManager() throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(8);
        try {
            List<Callable<Long>> reads = IntStream.range(0, 200)
                    .mapToObj(i -> (Callable<Long>) () -> repository.count(filter(null, null, null)))
                    .collect(Collectors.toList());
            for (Future<Long> read : pool.invokeAll(reads)) {
                assertEquals(5L, read.get());
            }
        } finally {
            pool.shutdown();
        }
    }

    private static HistoryFilter filter(String path, List<String> actions, List<String> userKeys) {
        return HistoryFilter.of(SCOPE, path, actions, userKeys, null, null);
    }

    private static List<String> ids(HistoryFilter filter, HistorySort sort, HistoryPage page) {
        return repository.page(filter, sort, page).stream().map(HistoryRow::getId).collect(Collectors.toList());
    }

    private static void insert(Connection connection, String id, long date, String path, String propertyName, String action,
            String userKey) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(
                "INSERT INTO jahia_contenthistory VALUES (?, ?, ?, ?, ?, ?, ?, ?)")) {
            statement.setString(1, id);
            statement.setLong(2, date);
            statement.setString(3, "uuid-" + id);
            statement.setString(4, propertyName);
            statement.setString(5, path);
            statement.setString(6, action);
            statement.setString(7, userKey);
            statement.setString(8, "message " + id);
            statement.executeUpdate();
        }
    }
}
