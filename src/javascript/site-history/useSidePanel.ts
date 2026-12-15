import { cmSetSidePanelSelection, type ContentSidePanelNode } from "@jahia/jcontent";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

const storeOf = () => globalThis.jahia?.reduxStore;

const subscribe = (listener: () => void) => storeOf()?.subscribe(listener) ?? (() => undefined);

const readSelection = () => storeOf()?.getState().jcontent?.sidePanelSelection ?? null;

const readFullScreen = () => storeOf()?.getState().jcontent?.previewIsFullScreen === true;

type Opened = { rowId: string; node: ContentSidePanelNode };

export type SidePanel = {
  /** The node in the panel, or null while the panel of this page is closed. */
  node: ContentSidePanelNode | null;
  /** The id of the row whose node is in the panel. */
  rowId: string | null;
  isFullScreen: boolean;
  open: (rowId: string, node: ContentSidePanelNode) => void;
  /** Leaves the selection to jContent, which a Locate sets before this page goes. */
  release: () => void;
};

/** Drives the side panel of jContent, whose selection lives in the redux store. */
export const useSidePanel = (): SidePanel => {
  const [opened, setOpened] = useState<Opened | null>(null);
  const selection = useSyncExternalStore(subscribe, readSelection);
  const isFullScreen = useSyncExternalStore(subscribe, readFullScreen);
  // The path that this page selected. The panel of jContent itself sets the selection too.
  const ownedPath = useRef<string | null>(null);

  // The store outlives the page, so the panel that this page opened closes with it.
  useEffect(
    () => () => {
      if (ownedPath.current && readSelection() === ownedPath.current) {
        storeOf()?.dispatch(cmSetSidePanelSelection(null));
      }
    },
    [],
  );

  const open = useCallback((rowId: string, node: ContentSidePanelNode) => {
    ownedPath.current = node.path;
    setOpened({ rowId, node });
    storeOf()?.dispatch(cmSetSidePanelSelection(node.path));
  }, []);

  const release = useCallback(() => {
    ownedPath.current = null;
  }, []);

  // The close button of the panel clears the selection, and a selection that another page left shows nothing here.
  const isOpen = opened !== null && selection === opened.node.path;
  return {
    node: isOpen ? opened.node : null,
    rowId: isOpen ? opened.rowId : null,
    isFullScreen: isOpen && isFullScreen,
    open,
    release,
  };
};
