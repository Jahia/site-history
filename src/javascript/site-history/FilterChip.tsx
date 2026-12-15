import { Button, ButtonGroup, ChevronDown, Close, Menu, MenuItem } from "@jahia/moonstone";
import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type ReactNode,
  type SetStateAction,
} from "react";
import { useTranslation } from "react-i18next";
import { NAMESPACE } from "../i18n.ts";
import styles from "./SiteHistoryApp.module.css";

export type FilterId = "date" | "path" | "user" | "action" | "language";

/** The state of a chip that the filter row owns. */
export type ChipState = Readonly<{ isOpen: boolean; onOpen: () => void; onClose: () => void }>;

/** What the body of an editor gets: the draft of the filter value, and the moves that close the editor. */
export type EditorState<D> = Readonly<{
  draft: D;
  setDraft: Dispatch<SetStateAction<D>>;
  /** Sets the filter to the draft and closes the editor, as the Apply button does. */
  apply: () => void;
  /** Drops the draft and closes the editor, and leaves the focus to a dialog, for a button that opens a picker. */
  closeForDialog: () => void;
}>;

type FilterChipProps<D> = ChipState & Readonly<{
  id: FilterId;
  name: string;
  /** The value as text. An empty text gives a dashed chip with no close button. */
  value: string;
  /** The value of the filter. The draft starts from it each time the editor opens. */
  initialDraft: D;
  /** Sets the filter to the draft, on Apply or on Enter in a text field. */
  onApply: (draft: D) => void;
  onClear: () => void;
  children: (editor: EditorState<D>) => ReactNode;
}>;

type FilterEditorProps<D> = Readonly<{
  name: string;
  initialDraft: D;
  onApply: (draft: D) => void;
  onClose: () => void;
  onCloseForDialog: () => void;
  children: (editor: EditorState<D>) => ReactNode;
}>;

/** The editor mounts when it opens, so each opening starts a new draft. */
const FilterEditor = <D,>({
  name,
  initialDraft,
  onApply,
  onClose,
  onCloseForDialog,
  children,
}: FilterEditorProps<D>) => {
  const { t } = useTranslation(NAMESPACE);
  const editorRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState(initialDraft);

  useEffect(() => {
    editorRef.current?.querySelector<HTMLElement>("input, [tabindex='0']")?.focus({ preventScroll: true });
  }, []);

  const apply = () => {
    onApply(draft);
    onClose();
  };

  return (
      <div
      ref={editorRef}
      role="dialog"
      aria-label={name}
      onKeyDown={event => {
        if (event.key === "Escape") {
          onClose();
        }
      }}
      >
          <MenuItem variant="title" label={name}/>
          {children({ draft, setDraft, apply, closeForDialog: onCloseForDialog })}
          <div className={styles.menuFooter}>
              <Button
          variant="ghost"
          label={t("siteHistory.filters.cancel")}
          data-sel-role="filter-editor-cancel"
          onClick={onClose}
        />
              <Button
          color="accent"
          label={t("siteHistory.filters.apply")}
          data-sel-role="filter-editor-apply"
          onClick={apply}
        />
          </div>
      </div>
  );
};

export const FilterChip = <D,>({
  id,
  name,
  value,
  initialDraft,
  isOpen,
  onOpen,
  onClose,
  onApply,
  onClear,
  children,
}: FilterChipProps<D>) => {
  const { t } = useTranslation(NAMESPACE);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const label = value ? t("siteHistory.filters.chip", { name, value, interpolation: { escapeValue: false } }) : name;
  const clearLabel = t("siteHistory.filters.clearOne", { name, interpolation: { escapeValue: false } });

  // Moonstone Button takes no ref, so the chip finds its first button.
  const focusChip = () => anchorRef.current?.querySelector("button")?.focus();

  // A new value changes a chip from one Button to a ButtonGroup, or back, so its button exists after the render only.
  const focusChipAfterRender = () => setTimeout(focusChip);

  const close = () => {
    onClose();
    focusChipAfterRender();
  };

  const closeForDialog = () => {
    onClose();
    focusChip();
  };

  const clear = () => {
    onClear();
    focusChipAfterRender();
  };

  const editButton = (
      <Button
      variant="outlined"
      className={value ? `${styles.chipValue} ${styles.chipFilled}` : styles.chipEmpty}
      label={
        value ? (
            <>
                <strong>{t("siteHistory.filters.chipName", { name, interpolation: { escapeValue: false } })}</strong> {value}
            </>
        ) : (
          name
        )
      }
      iconEnd={<ChevronDown/>}
      title={value ? label : undefined}
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      data-sel-role="filter-chip-edit"
      onClick={() => (isOpen ? close() : onOpen())}
    />
  );

  return (
      <>
          <span ref={anchorRef} className={styles.chip} data-sel-role="filter-chip" data-sel-filter={id}>
              {value ? (
                  <ButtonGroup variant="outlined" color="accent">
                      {editButton}
                      <Button
              className={`${styles.chipFilled} ${styles.chipClear}`}
              icon={<Close/>}
              aria-label={clearLabel}
              title={clearLabel}
              data-sel-role="filter-chip-clear"
              onClick={clear}
            />
                  </ButtonGroup>
        ) : (
          editButton
        )}
          </span>
          {isOpen && (
          <Menu
          isDisplayed
          hasSearch={false}
          anchorEl={anchorRef as MutableRefObject<HTMLElement>}
          data-sel-role="filter-editor"
          data-sel-filter={id}
          onClose={close}
          >
              <FilterEditor
            name={name}
            initialDraft={initialDraft}
            onApply={onApply}
            onClose={close}
            onCloseForDialog={closeForDialog}
              >
                  {children}
              </FilterEditor>
          </Menu>
      )}
      </>
  );
};
