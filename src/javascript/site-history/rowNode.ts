import { gql, type ApolloClient, type NormalizedCacheObject } from "@apollo/client";
import { ContentSidePanelNodeFragment, type ContentSidePanelNode } from "@jahia/jcontent";

// The fragment of jContent is a graphql-tag document, so this query is not a gql.tada document.
const ROW_NODE_QUERY = gql`
  query siteHistoryRowNode($uuid: String!) {
    jcr {
      nodeById(uuid: $uuid) {
        ...ContentSidePanelNode
        language: property(name: "jcr:language") {
          value
        }
        parent {
          ...ContentSidePanelNode
        }
      }
    }
  }
  ${ContentSidePanelNodeFragment}
`;

type RowNodeData = {
  jcr?: {
    nodeById?:
      | (ContentSidePanelNode & {
          primaryNodeType: { name: string };
          language: { value: string | null } | null;
          parent: ContentSidePanelNode | null;
        })
      | null;
  };
};

export type RowNode = {
  /** The node that the actions of the row open, edit and locate. */
  node: ContentSidePanelNode;
  /** The language of the translation node of the row, or null for a node that is not a translation. */
  language: string | null;
};

/** Gives the content node of a row, or null when the node no longer exists. */
export const resolveRowNode = async (
  client: ApolloClient<NormalizedCacheObject>,
  uuid: string,
): Promise<RowNode | null> => {
  // An unknown uuid gives an error and a null node, so the errors stay in the result.
  const { data } = await client.query<RowNodeData>({
    query: ROW_NODE_QUERY,
    variables: { uuid },
    errorPolicy: "all",
    fetchPolicy: "network-only",
  });
  const node = data?.jcr?.nodeById;
  if (!node) {
    return null;
  }
  // A translation node holds the i18n properties of its parent, in the language of its jcr:language.
  if (node.primaryNodeType.name === "jnt:translation") {
    return node.parent ? { node: node.parent, language: node.language?.value ?? null } : null;
  }
  return { node, language: null };
};
