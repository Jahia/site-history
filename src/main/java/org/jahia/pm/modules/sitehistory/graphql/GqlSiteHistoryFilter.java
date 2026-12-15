package org.jahia.pm.modules.sitehistory.graphql;

import graphql.annotations.annotationTypes.GraphQLDescription;
import graphql.annotations.annotationTypes.GraphQLField;
import graphql.annotations.annotationTypes.GraphQLName;

import java.util.List;

@GraphQLName("SiteHistoryFilter")
@GraphQLDescription("History rows that match every field that is set. A null or empty field matches every row")
public class GqlSiteHistoryFilter {

    @GraphQLField
    @GraphQLDescription("Rows whose action is one of these values, at most 20 values")
    private final List<String> actions;

    @GraphQLField
    @GraphQLDescription("Rows whose user key is one of these user names, at most 100 values")
    private final List<String> userKeys;

    @GraphQLField
    @GraphQLDescription("Rows dated at or after this time, in milliseconds since epoch")
    private final Long fromTimestamp;

    @GraphQLField
    @GraphQLDescription("Rows dated before this time, in milliseconds since epoch")
    private final Long beforeTimestamp;

    @GraphQLField
    @GraphQLDescription("Rows of this path and of the paths below it. The path is the node path or a path below it")
    private final String path;

    @GraphQLField
    @GraphQLDescription("Rows of one of these languages, at most 100 values: rows whose path has the segment "
            + "j:translation_<language>. With sharedByAllLanguages true, the rows shared by all languages too")
    private final List<String> languages;

    @GraphQLField
    @GraphQLDescription("True for the rows shared by all languages, whose path has no j:translation_<language> segment. "
            + "With languages, the rows of these languages too. Null or false keeps the shared rows only when languages "
            + "is null or empty")
    private final Boolean sharedByAllLanguages;

    public GqlSiteHistoryFilter(@GraphQLName("actions") List<String> actions,
                                  @GraphQLName("userKeys") List<String> userKeys,
                                  @GraphQLName("fromTimestamp") Long fromTimestamp,
                                  @GraphQLName("beforeTimestamp") Long beforeTimestamp,
                                  @GraphQLName("path") String path,
                                  @GraphQLName("languages") List<String> languages,
                                  @GraphQLName("sharedByAllLanguages") Boolean sharedByAllLanguages) {
        this.actions = actions;
        this.userKeys = userKeys;
        this.fromTimestamp = fromTimestamp;
        this.beforeTimestamp = beforeTimestamp;
        this.path = path;
        this.languages = languages;
        this.sharedByAllLanguages = sharedByAllLanguages;
    }

    public List<String> getActions() {
        return actions;
    }

    public List<String> getUserKeys() {
        return userKeys;
    }

    public Long getFromTimestamp() {
        return fromTimestamp;
    }

    public Long getBeforeTimestamp() {
        return beforeTimestamp;
    }

    public String getPath() {
        return path;
    }

    public List<String> getLanguages() {
        return languages;
    }

    public Boolean getSharedByAllLanguages() {
        return sharedByAllLanguages;
    }
}
