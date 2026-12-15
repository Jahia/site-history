import { Button, Edit, Menu, MenuItem, MoreVert, Search, Visibility } from "@jahia/moonstone";
import { TableCellActions } from "@jahia/moonstone/DataTable";
import type { ContentSidePanelNode } from "@jahia/jcontent";
import {
  forwardRef,
  useRef,
  useState,
  type KeyboardEvent,
  type MutableRefObject,
  type ReactElement,
} from "react";
import { useTranslation } from "react-i18next";
import { NAMESPACE } from "../i18n.ts";
import { goToTarget, resolveLocateTarget } from "./locate.ts";
import { resolveRowNode, type RowNode } from "./rowNode.ts";
import styles from "./SiteHistoryApp.module.css";

const ANCHOR_ORIGIN = { horizontal: "right", vertical: "bottom" } as const;
const TRANSFORM_ORIGIN = { horizontal: "right", vertical: "top" } as const;

// The cell holds the eye and the more button side by side, as moonstone places its actionsOnHover outside the cell.
// The width of the actions column of the Search & Replace results, padding included.
const CELL_WIDTH = "92px";

type RowActionsProps = Readonly<{
  uuid: string;
  isDeleted: boolean;
  siteKey: string;
  /** The language of jContent, for a row that names no language. */
  language: string;
  onOpenSidePanel: (node: ContentSidePanelNode) => void;
  onLocate: () => void;
}>;

/** The cell of the row actions. DataTable gives it a ref to size the header cell above it. */
export const RowActions = forwardRef<HTMLTableCellElement, RowActionsProps>(
  ({ uuid, isDeleted, siteKey, language, onOpenSidePanel, onLocate }, ref) => {
    const { t } = useTranslation(NAMESPACE);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    // A node can be deleted after the page loaded, and an action then finds no node.
    const [isMissing, setIsMissing] = useState(false);
    const anchorRef = useRef<HTMLSpanElement>(null);
    const isGone = isDeleted || isMissing;
    const className = `${styles.denseCell} ${styles.actionsCell}`;

    if (!uuid) {
      return (
        <TableCellActions
          ref={ref}
          className={className}
          width={CELL_WIDTH}
          data-sel-role="row-actions"
        />
      );
    }

    const withRowNode = (action: (rowNode: RowNode) => void) => {
      setIsMenuOpen(false);
      const client = globalThis.jahia?.apolloClient;
      if (!client) {
        return;
      }
      // A failed request is not a missing node, so the next click tries again.
      resolveRowNode(client, uuid).then(
        (rowNode) => (rowNode ? action(rowNode) : setIsMissing(true)),
        () => undefined,
      );
    };

    const openSidePanel = () => withRowNode(({ node }) => onOpenSidePanel(node));

    const edit = () =>
      withRowNode(({ node, language: rowLanguage }) =>
        globalThis.CE_API?.edit?.({
          uuid: node.uuid,
          site: siteKey,
          lang: rowLanguage ?? language,
          isFullscreen: false,
        }),
      );

    const locate = () => {
      setIsMenuOpen(false);
      const client = globalThis.jahia?.apolloClient;
      if (!client) {
        return;
      }
      resolveLocateTarget(client, uuid, language).then(
        (target) => {
          if (!target) {
            setIsMissing(true);
            return;
          }
          onLocate();
          goToTarget(target);
        },
        () => undefined,
      );
    };

    const item = (key: string, label: string, icon: ReactElement, onSelect: () => void) => (
      <MenuItem
        key={key}
        role="menuitem"
        tabIndex={isGone ? -1 : 0}
        label={label}
        iconStart={icon}
        isDisabled={isGone}
        aria-disabled={isGone}
        data-sel-role={`row-action-${key}`}
        onClick={isGone ? undefined : onSelect}
        onKeyUp={(event: KeyboardEvent) => {
          if (!isGone && (event.key === "Enter" || event.key === " ")) {
            onSelect();
          }
        }}
      />
    );

    const menuItems = [
      ...(isGone
        ? [
            <MenuItem
              key="missing"
              variant="title"
              label={t("siteHistory.rowActions.missing")}
              data-sel-role="row-action-missing"
            />,
          ]
        : []),
      item("sidePanel", t("siteHistory.rowActions.openSidePanel"), <Visibility />, openSidePanel),
      item("edit", t("siteHistory.rowActions.edit"), <Edit />, edit),
      item("locate", t("siteHistory.rowActions.locate"), <Search />, locate),
    ];

    return (
      <TableCellActions
        ref={ref}
        className={isMenuOpen ? `${className} ${styles.actionsCellOpen}` : className}
        width={CELL_WIDTH}
        data-sel-role="row-actions"
        data-sel-state={isGone ? "missing" : "exists"}
        actions={
          <>
            <div className={styles.rowActionButtons}>
              {!isGone && (
                <Button
                  className={styles.rowActionOnHover}
                  variant="ghost"
                  size="big"
                  icon={<Visibility />}
                  aria-label={t("siteHistory.rowActions.openSidePanel")}
                  title={t("siteHistory.rowActions.openSidePanel")}
                  data-sel-role="row-action-eye"
                  onClick={openSidePanel}
                />
              )}
              <span ref={anchorRef} className={styles.rowMenuAnchor}>
                <Button
                  variant="ghost"
                  size="big"
                  icon={<MoreVert />}
                  aria-label={t("siteHistory.rowActions.more")}
                  aria-haspopup="menu"
                  aria-expanded={isMenuOpen}
                  title={t("siteHistory.rowActions.more")}
                  data-sel-role="row-action-more"
                  onClick={() => setIsMenuOpen(!isMenuOpen)}
                />
              </span>
            </div>
            {/* A page holds up to 100 rows, so a menu exists only while it is open. */}
            {isMenuOpen && (
              <Menu
                isDisplayed
                anchorEl={anchorRef as MutableRefObject<HTMLElement>}
                anchorElOrigin={ANCHOR_ORIGIN}
                transformElOrigin={TRANSFORM_ORIGIN}
                minWidth="200px"
                data-sel-role="row-actions-menu"
                onClose={() => setIsMenuOpen(false)}
              >
                {menuItems}
              </Menu>
            )}
          </>
        }
      />
    );
  },
);

RowActions.displayName = "RowActions";
