/**
 * The members of the federated module `@jahia/jcontent` that Site history imports. jContent 3.8.0 exports them.
 * The Vite federation plugin maps the import to `appShell.remotes.jcontent`, so no package installs it.
 */
declare module "@jahia/jcontent" {
  import type { ComponentType } from "react";
  import type { DocumentNode } from "graphql";

  /** The node that ContentSidePanel shows: the fields of ContentSidePanelNodeFragment. */
  export type ContentSidePanelNode = {
    uuid: string;
    path: string;
    name: string;
    [field: string]: unknown;
  };

  /** The side panel of jContent. It shows while `state.jcontent.sidePanelSelection` holds a path, in a flex row. */
  export const ContentSidePanel: ComponentType<{ node: ContentSidePanelNode | null }>;

  /** The fragment `ContentSidePanelNode` on JCRNode, which selects every field that ContentSidePanel reads. */
  export const ContentSidePanelNodeFragment: DocumentNode;

  /** A redux thunk, which the store of jContent runs. */
  export type SidePanelThunk = (
    dispatch: (action: unknown) => unknown,
    getState: () => unknown,
  ) => void;

  /** A path opens the side panel, and null closes it. */
  export const cmSetSidePanelSelection: (path: string | null) => SidePanelThunk;
}
