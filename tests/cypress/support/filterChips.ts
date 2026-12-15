// A chip of the filter row opens its editor in a moonstone Menu, so a filter control exists only while its editor is open.
export const FILTERS = '[data-sel-role="site-history-filters"]';
export const CHIP = '[data-sel-role="filter-chip"]';
export const ADD_FILTER = `${FILTERS} [data-sel-role="filter-add"]`;
export const ADD_FILTER_ITEMS = '[data-sel-role="filter-add-menu"] [data-sel-role="filter-add-item"]';
export const ACTION_ITEMS = '[data-sel-role="filter-action"]';
export const LANGUAGE_ITEMS = '[data-sel-role="filter-language"]';
export const MENU_OVERLAY = '.moonstone-menu_overlay';
export const PATH_FILTER = '[data-sel-role="filter-path"]';

export const chip = (filter: string): string => `${FILTERS} ${CHIP}[data-sel-filter="${filter}"]`;
export const chipButton = (filter: string): string => `${chip(filter)} [data-sel-role="filter-chip-edit"]`;
export const chipClear = (filter: string): string => `${chip(filter)} [data-sel-role="filter-chip-clear"]`;
export const editor = (filter: string): string => `[data-sel-role="filter-editor"][data-sel-filter="${filter}"]`;

export const openEditor = (filter: string) => {
    cy.get(chipButton(filter)).click();
    cy.get(editor(filter)).should('be.visible');
};

// Add filter puts a User, Action or Language chip in the row and opens its editor at once.
export const addFilter = (filter: string) => {
    cy.get(ADD_FILTER).click();
    cy.get(`${ADD_FILTER_ITEMS}[data-sel-filter="${filter}"]`).click();
    cy.get(editor(filter)).should('be.visible');
};

// Apply sets the filter to the draft of the editor, and Cancel drops the draft. Both close the editor.
export const applyEditor = (filter: string) => {
    cy.get(`${editor(filter)} [data-sel-role="filter-editor-apply"]`).click();
    cy.get(editor(filter)).should('not.exist');
};

export const cancelEditor = (filter: string) => {
    cy.get(`${editor(filter)} [data-sel-role="filter-editor-cancel"]`).click();
    cy.get(editor(filter)).should('not.exist');
};

export const expectChip = (filter: string, text: string) => cy.get(chipButton(filter)).should('have.text', text);

// Enter in the field applies the typed path, as Apply does, and closes the editor.
export const typePath = (path: string) => {
    openEditor('path');
    cy.get(PATH_FILTER).type(`${path}{enter}`);
    cy.get(editor('path')).should('not.exist');
    expectChip('path', `Path: ${path}`);
};

// A click on an action toggles it in the draft, and the editor stays open for the next action.
export const toggleActions = (...labels: string[]) =>
    labels.forEach(label => cy.contains(`${editor('action')} ${ACTION_ITEMS}`, new RegExp(`^${label}$`)).click());

export const selectActions = (...labels: string[]) => {
    addFilter('action');
    toggleActions(...labels);
    applyEditor('action');
};

// A click on a language toggles it in the draft, and the editor stays open for the next language.
export const toggleLanguages = (...labels: string[]) =>
    labels.forEach(label => cy.contains(`${editor('language')} ${LANGUAGE_ITEMS}`, new RegExp(`^${label}$`)).click());

export const selectLanguages = (...labels: string[]) => {
    addFilter('language');
    toggleLanguages(...labels);
    applyEditor('language');
};
