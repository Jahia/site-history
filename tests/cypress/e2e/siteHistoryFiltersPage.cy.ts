import {
    ACTION_ITEMS,
    addFilter,
    ADD_FILTER,
    ADD_FILTER_ITEMS,
    applyEditor,
    cancelEditor,
    chip,
    CHIP,
    chipButton,
    chipClear,
    editor,
    expectChip,
    FILTERS,
    MENU_OVERLAY,
    openEditor,
    PATH_FILTER,
    selectActions,
    selectLanguages,
    toggleActions,
    typePath
} from '../support/filterChips';
import {
    AUTHOR,
    CONTENT_FOLDER,
    CONTENT_FOLDER_PATH,
    DEFAULT_COLUMN_LABELS,
    HistoryFilter,
    historyTotal,
    isInScope,
    PAGE_SIZE,
    SITE_KEY,
    SITE_PATH,
    TEXT_1_PATH,
    waitForStableTotal
} from '../support/siteHistory';

const TABLE = '[data-sel-role="site-history-table"]';
const ROWS = `${TABLE} tbody tr`;
const TOTAL_ITEMS = `${TABLE} [data-testid="pagination-total-items"]`;
const NEXT_PAGE = `${TABLE} [data-testid="pagination-button-next-page"]`;
const NO_MATCH = '[data-sel-role="site-history-no-match"]';
const ERROR = '[data-sel-role="site-history-error"]';
const PATH_PICKER_BUTTON = '[data-sel-role="filter-path-picker"]';
const DATE_FROM = '[data-sel-role="filter-date-from"]';
const DATE_TO = '[data-sel-role="filter-date-to"]';
const USER_FILTER = '[data-sel-role="filter-user"]';
const USER_PICKER_BUTTON = '[data-sel-role="filter-user-picker"]';
const CLEAR_FILTERS = '[data-sel-role="filter-clear"]';
const COLUMN_CHOICE = '[data-sel-role="column-choice"]';
const ROW_CONTROLS = [
    `${CHIP}[data-sel-filter="date"]`,
    `${CHIP}[data-sel-filter="path"]`,
    '[data-sel-role="filter-add"]',
    COLUMN_CHOICE
];
const PICKER = '[data-sel-role="picker-dialog"][data-sel-type="user"]';
const EDITORIAL_PICKER = '[data-sel-role="picker-dialog"][data-sel-type="editorial"]';
const CONTENT_FOLDERS_ACCORDION =
    'section[data-registry-key="accordionItem:picker-content-folders"] header[role="accordion-item"]';
const PICKER_SEARCH = `${PICKER} input[role="searchbox"]`;
const PICKER_SELECTION = `${PICKER} [data-cm-role="selection-caption"]`;
const PAGE = '[data-sel-role="site-history"]';
const LOAD_TIMEOUT = 30000;
const UI_LOCALE = 'en';

const textsOf = ($elements: JQuery<HTMLElement>) =>
    Cypress.$.makeArray($elements).map(element => (element.textContent ?? '').trim());

const outsideOf = (paths: string[], scopePath: string): string[] => paths.filter(path => !isInScope(path, scopePath));

const cellsOf = (columnLabel: string) => `${ROWS} td:nth-child(${DEFAULT_COLUMN_LABELS.indexOf(columnLabel) + 1})`;

// The commands fill the array before cy.wrap yields it.
const totalsOf = (...filters: HistoryFilter[]): Cypress.Chainable<number[]> => {
    const totals: number[] = [];
    filters.forEach(filter => historyTotal(SITE_PATH, filter).then(count => totals.push(count)));
    return cy.wrap(totals);
};

const boxOf = (element: HTMLElement): DOMRect => element.getBoundingClientRect();

const middleOf = (box: DOMRect): number => (box.top + box.bottom) / 2;

const totalOf = (paginationText: string): number => Number(/ of (\d+)$/.exec(paginationText)?.[1]);

const dayFromToday = (days: number): Date => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
};

const formatDay = (date: Date): string => new Intl.DateTimeFormat(UI_LOCALE).format(date);

// DateTimeInput reads the digits in the order of its locale, and Enter puts the typed date in the draft.
const typeDay = (selector: string, date: Date) => {
    const text = formatDay(date);
    cy.get(selector).clear();
    cy.get(selector).type(`${text}{enter}`);
    cy.get(selector).should('have.value', text);
};

const typeDate = (selector: string, date: Date) => {
    openEditor('date');
    typeDay(selector, date);
    applyEditor('date');
};

const expectTotal = (expected: number) =>
    cy
        .get(TOTAL_ITEMS, {timeout: LOAD_TIMEOUT})
        .invoke('text')
        .should('match', new RegExp(` of ${expected}$`));

const pickerCheckbox = (username: string) =>
    `${PICKER} [data-cm-role="table-content-list-row"][data-sel-name="${username}"] [data-cm-role="table-content-list-cell-selection"] input`;

// The jContent user picker searches after 3 characters. With several users allowed, the checkbox of a row toggles the user.
const toggleUserInPicker = (username: string, checked: boolean) => {
    cy.get(PICKER_SEARCH, {timeout: LOAD_TIMEOUT}).should('be.visible').clear();
    cy.get(PICKER_SEARCH).type(username, {delay: 100});
    cy.get(pickerCheckbox(username), {timeout: LOAD_TIMEOUT}).click();
    cy.get(pickerCheckbox(username)).should('have.attr', 'aria-checked', String(checked));
};

// The jContent picker opens below the editor Menu, so its button closes the editor first.
const openUserPicker = () => {
    cy.get(USER_PICKER_BUTTON).click();
    cy.get(editor('user')).should('not.exist');
};

const pickUser = (username: string) => {
    openUserPicker();
    toggleUserInPicker(username, true);
    cy.get(`${PICKER_SELECTION} [data-sel-role="1-item-selected"]`).should('be.visible');
    cy.get(`${PICKER} [data-sel-picker-dialog-action="done"]`).click();
    cy.get(PICKER).should('not.exist');
};

// The editorial picker opens on the Pages accordion. It selects a folder 300 ms after a click, because a double-click opens the folder.
const pickContentFolder = (folderName: string) => {
    openEditor('path');
    cy.get(PATH_PICKER_BUTTON).click();
    cy.get(editor('path')).should('not.exist');
    cy.get(EDITORIAL_PICKER, {timeout: LOAD_TIMEOUT}).should('be.visible');
    cy.get(CONTENT_FOLDERS_ACCORDION).click();
    cy.get(`${EDITORIAL_PICKER} [data-cm-role="table-content-list-row"][data-sel-name="${folderName}"]`, {
        timeout: LOAD_TIMEOUT
    }).click();
    cy.get(`${EDITORIAL_PICKER} [data-cm-role="selection-caption"] [data-sel-role="item-selected"]`).should(
        'be.visible'
    );
    cy.get(`${EDITORIAL_PICKER} [data-sel-picker-dialog-action="done"]`).click();
    cy.get(EDITORIAL_PICKER).should('not.exist');
};

// The table keeps the previous rows while a query runs, and aria-busy marks that state.
const waitForFilteredRows = () => {
    cy.get(CLEAR_FILTERS).should('not.be.disabled');
    cy.get(TABLE, {timeout: LOAD_TIMEOUT}).should('have.attr', 'aria-busy', 'false');
};

describe('Site history filters', () => {
    let total: number;

    const expectAllRows = () =>
        cy
            .get(TOTAL_ITEMS, {timeout: LOAD_TIMEOUT})
            .invoke('text')
            .should('match', new RegExp(`^1-${PAGE_SIZE} of ${total}$`));

    before(() => {
        waitForStableTotal(SITE_PATH).then(count => {
            total = count;
        });
    });

    beforeEach(() => {
        cy.login();
        cy.visit(`/jahia/jcontent/${SITE_KEY}/en/apps/siteHistory`);
        cy.get(ROWS, {timeout: LOAD_TIMEOUT}).should('have.length', PAGE_SIZE);
        expectAllRows();
        cy.get(CLEAR_FILTERS).should('be.disabled');
    });

    it('shows the Date and Path chips, Add filter and the column choice in one row on top of the table', () => {
        cy.get(`${PAGE} header`).find(ROW_CONTROLS.join(', ')).should('not.exist');
        cy.get(chip('user')).should('not.exist');
        cy.get(chip('action')).should('not.exist');
        // An empty pinned chip has no close button.
        cy.get(chipClear('date')).should('not.exist');
        cy.get(chipClear('path')).should('not.exist');
        cy.get(FILTERS).should($filters => {
            const filters = boxOf($filters[0]);
            expect(filters.top, 'top of the filters').to.be.at.least(boxOf(Cypress.$(`${PAGE} header`)[0]).bottom);
            expect(filters.bottom, 'bottom of the filters').to.be.closeTo(boxOf(Cypress.$(TABLE)[0]).top, 1);
            const controls = ROW_CONTROLS.map(selector => {
                expect($filters.find(selector), `${selector} in the filters`).to.have.length(1);
                return boxOf($filters.find(selector)[0]);
            });
            controls.slice(1).forEach((control, index) => {
                expect(control.left, `left edge of ${ROW_CONTROLS[index + 1]}`).to.be.above(controls[index].right);
                expect(middleOf(control), `middle of ${ROW_CONTROLS[index + 1]}`).to.be.closeTo(
                    middleOf(controls[0]),
                    2
                );
            });
            const paddingRight = parseFloat(getComputedStyle($filters[0]).paddingRight);
            expect(controls[controls.length - 1].right, 'right edge of the column choice').to.be.closeTo(
                filters.right - paddingRight,
                1
            );
        });
    });

    it('lists in Add filter the filters that are not in the row, and disables it with five chips', () => {
        cy.get(ADD_FILTER).click();
        cy.get(ADD_FILTER_ITEMS).should($items => {
            expect(
                Cypress.$.makeArray($items).map(item => item.dataset.selFilter),
                'filters in Add filter'
            ).to.deep.equal(['user', 'action', 'language']);
        });
        cy.get(`${ADD_FILTER_ITEMS}[data-sel-filter="user"]`).click();
        cy.get(editor('user')).should('be.visible');
        cy.focused().should('match', USER_FILTER);
        // An added filter with no value leaves the row when its editor closes.
        cancelEditor('user');
        cy.get(chip('user')).should('not.exist');

        addFilter('user');
        cy.get(USER_FILTER).type('root{enter}');
        cy.get(editor('user')).should('not.exist');
        selectActions('Published');
        cy.get(ADD_FILTER).should('not.be.disabled');
        selectLanguages('English');
        cy.get(ADD_FILTER).should('be.disabled');
        cy.get(`${FILTERS} ${CHIP}`).should($chips => {
            expect(
                Cypress.$.makeArray($chips).map(element => element.dataset.selFilter),
                'chips in the row'
            ).to.deep.equal(['date', 'path', 'user', 'action', 'language']);
        });
    });

    it('lists the rows of the selected action', () => {
        selectActions('Published');
        expectChip('action', 'Action: Published');
        cy.get(TOTAL_ITEMS, {timeout: LOAD_TIMEOUT}).should($total => {
            expect(totalOf($total.text()), 'total of the published rows').to.be.above(0).and.below(total);
        });
        cy.get(cellsOf('Action')).should($cells => {
            const actions = textsOf($cells);
            expect(actions, 'Action cells').not.to.be.empty;
            expect(Cypress._.uniq(actions), 'Action cells').to.deep.equal(['Published']);
        });
    });

    it('names the selected actions in the Action chip, on one line', () => {
        const label = 'Action: Added, Created, Published';
        selectActions('Published', 'Added', 'Created');
        expectChip('action', label);
        cy.get(chipButton('action')).should('have.attr', 'title', label);
        cy.get(FILTERS).should($filters => {
            const action = boxOf($filters.find(`${CHIP}[data-sel-filter="action"] button`)[0]);
            const date = boxOf($filters.find(`${CHIP}[data-sel-filter="date"] button`)[0]);
            expect(action.height, 'height of the Action chip').to.be.closeTo(date.height, 0.5);
        });
    });

    // A fresh sh_1 has one "added" row for each of its 122 text nodes, more than one page.
    it('returns to page 1 when a filter changes', () => {
        historyTotal(SITE_PATH, {actions: ['added']}).then(addedTotal => {
            expect(addedTotal, 'added rows, more than one page').to.be.above(PAGE_SIZE);
            cy.get(NEXT_PAGE).click();
            cy.get(TOTAL_ITEMS)
                .invoke('text')
                .should('match', new RegExp(`^${PAGE_SIZE + 1}-`));
            selectActions('Added');
            cy.get(TOTAL_ITEMS, {timeout: LOAD_TIMEOUT})
                .invoke('text')
                .should('match', new RegExp(`^1-${PAGE_SIZE} of ${addedTotal}$`));
        });
    });

    it('shows no row from tomorrow on', () => {
        typeDate(DATE_FROM, dayFromToday(1));
        expectChip('date', `Date: from ${formatDay(dayFromToday(1))}`);
        cy.contains(NO_MATCH, 'No history entry matches the filters', {timeout: LOAD_TIMEOUT}).should('be.visible');
    });

    it('includes the rows of the end date and excludes the rows after it', () => {
        typeDate(DATE_TO, dayFromToday(0));
        waitForFilteredRows();
        expectAllRows();

        historyTotal(SITE_PATH, {beforeTimestamp: dayFromToday(0).getTime()}).then(beforeToday => {
            expect(beforeToday, 'rows before today').to.be.below(total);
            typeDate(DATE_TO, dayFromToday(-1));
            if (beforeToday === 0) {
                cy.contains(NO_MATCH, 'No history entry matches the filters', {timeout: LOAD_TIMEOUT}).should(
                    'be.visible'
                );
            } else {
                expectTotal(beforeToday);
            }
        });
    });

    it('lists the rows of a path and of the paths below it', () => {
        typePath(TEXT_1_PATH);
        waitForFilteredRows();
        cy.get(cellsOf('Path')).should($cells => {
            const paths = textsOf($cells);
            expect(paths, 'Path cells').not.to.be.empty;
            expect(outsideOf(paths, TEXT_1_PATH), `paths outside ${TEXT_1_PATH}`).to.deep.equal([]);
        });
    });

    it('drops the typed path when Escape closes the editor', () => {
        openEditor('path');
        cy.focused().should('match', PATH_FILTER);
        cy.get(PATH_FILTER).type(TEXT_1_PATH);
        cy.get(PATH_FILTER).type('{esc}');
        cy.get(editor('path')).should('not.exist');
        cy.focused().should('match', chipButton('path'));
        expectChip('path', 'Path');
        cy.get(CLEAR_FILTERS).should('be.disabled');
        expectAllRows();
        // The editor opens on the value of the filter, not on the dropped draft.
        openEditor('path');
        cy.get(PATH_FILTER).should('have.value', '');
    });

    it('keeps the filter when Cancel or a click outside closes the editor', () => {
        typePath(TEXT_1_PATH);
        waitForFilteredRows();

        openEditor('path');
        cy.get(PATH_FILTER).should('have.value', TEXT_1_PATH);
        cy.get(PATH_FILTER).clear();
        cy.get(PATH_FILTER).type(CONTENT_FOLDER_PATH);
        cancelEditor('path');
        expectChip('path', `Path: ${TEXT_1_PATH}`);

        openEditor('path');
        cy.get(PATH_FILTER).should('have.value', TEXT_1_PATH);
        cy.get(PATH_FILTER).clear();
        cy.get(MENU_OVERLAY).click('topLeft');
        cy.get(editor('path')).should('not.exist');
        expectChip('path', `Path: ${TEXT_1_PATH}`);

        // An added filter whose draft is dropped holds no value, so it leaves the row.
        addFilter('action');
        toggleActions('Published');
        cy.get(MENU_OVERLAY).click('topLeft');
        cy.get(chip('action')).should('not.exist');
        cy.get(TABLE, {timeout: LOAD_TIMEOUT}).should('have.attr', 'aria-busy', 'false');
        cy.get(cellsOf('Path')).should($cells => {
            expect(outsideOf(textsOf($cells), TEXT_1_PATH), `paths outside ${TEXT_1_PATH}`).to.deep.equal([]);
        });
    });

    it('keeps the rows while the Action draft changes, and applies it on Apply', () => {
        addFilter('action');
        toggleActions('Published', 'Added', 'Added');
        cy.get(`${editor('action')} ${ACTION_ITEMS}[aria-checked="true"]`).should('have.length', 1);
        cy.get(CLEAR_FILTERS).should('be.disabled');
        expectAllRows();

        applyEditor('action');
        expectChip('action', 'Action: Published');
        waitForFilteredRows();
        cy.get(cellsOf('Action')).should($cells => {
            expect(Cypress._.uniq(textsOf($cells)), 'Action cells').to.deep.equal(['Published']);
        });
    });

    it('applies the From and To days together on Apply', () => {
        const from = dayFromToday(-30);
        const to = dayFromToday(0);
        openEditor('date');
        typeDay(DATE_FROM, from);
        typeDay(DATE_TO, to);
        // Enter in a day field leaves the editor open, so the From day waits for the To day.
        cy.get(editor('date')).should('be.visible');
        cy.get(CLEAR_FILTERS).should('be.disabled');
        expectAllRows();

        applyEditor('date');
        expectChip('date', `Date: ${formatDay(from)} to ${formatDay(to)}`);
        waitForFilteredRows();
    });

    it('keeps a pinned chip and removes an added chip when the close button clears its value', () => {
        typePath(TEXT_1_PATH);
        waitForFilteredRows();
        cy.get(chipClear('path')).click();
        expectChip('path', 'Path');
        cy.get(chipClear('path')).should('not.exist');
        expectAllRows();

        addFilter('user');
        cy.get(USER_FILTER).type('root{enter}');
        cy.get(editor('user')).should('not.exist');
        expectChip('user', 'User: root');
        cy.get(chipClear('user')).click();
        cy.get(chip('user')).should('not.exist');
        expectAllRows();
        cy.get(CLEAR_FILTERS).should('be.disabled');
    });

    it('lists the rows of the node picked in the editorial picker and of the nodes below it', () => {
        historyTotal(SITE_PATH, {path: CONTENT_FOLDER_PATH}).then(folderTotal => {
            expect(folderTotal, `rows of ${CONTENT_FOLDER_PATH}`).to.be.above(0).and.below(total);
            pickContentFolder(CONTENT_FOLDER);
            expectChip('path', `Path: ${CONTENT_FOLDER_PATH}`);
            waitForFilteredRows();
            expectTotal(folderTotal);
            cy.get(cellsOf('Path')).should($cells => {
                const paths = textsOf($cells);
                expect(paths, 'Path cells').to.include(`${CONTENT_FOLDER_PATH}/text-1`);
                expect(outsideOf(paths, CONTENT_FOLDER_PATH), `paths outside ${CONTENT_FOLDER_PATH}`).to.deep.equal([]);
            });
        });
    });

    it('states that a path outside the site is refused', () => {
        typePath('/sites/sh_10');
        cy.contains(ERROR, `The path must be ${SITE_PATH} or a path below it`, {timeout: LOAD_TIMEOUT}).should(
            'be.visible'
        );
    });

    it('lists the rows of the user keys typed in the user filter', () => {
        totalsOf({userKeys: ['root']}, {userKeys: [AUTHOR.username]}).then(([rootTotal, authorTotal]) => {
            expect(rootTotal, 'rows of root').to.be.above(0);
            expect(authorTotal, 'rows of sh-author').to.be.above(0);
            // Enter applies the typed list, without its blanks and duplicates, and closes the editor.
            addFilter('user');
            cy.get(USER_FILTER).type(` root ,, ${AUTHOR.username}, root{enter}`);
            cy.get(editor('user')).should('not.exist');
            expectChip('user', `User: root, ${AUTHOR.username}`);
            waitForFilteredRows();
            expectTotal(rootTotal + authorTotal);
            cy.get(cellsOf('User')).should($cells => {
                const users = Cypress._.uniq(textsOf($cells));
                expect(users, 'User cells').not.to.be.empty;
                expect(Cypress._.without(users, 'root', AUTHOR.username), 'other users').to.deep.equal([]);
            });

            // A key matches a whole user name, so the start of a user name matches no row.
            openEditor('user');
            cy.get(USER_FILTER).should('have.value', `root, ${AUTHOR.username}`);
            cy.get(USER_FILTER).clear();
            cy.get(USER_FILTER).type('root, sh-auth{enter}');
            expectChip('user', 'User: root, sh-auth');
            expectTotal(rootTotal);
            cy.get(cellsOf('User')).should($cells => {
                expect(Cypress._.uniq(textsOf($cells)), 'User cells').to.deep.equal(['root']);
            });
        });
    });

    it('lists the rows of the user picked in the jContent user picker', () => {
        historyTotal(SITE_PATH, {userKeys: [AUTHOR.username]}).then(authorTotal => {
            expect(authorTotal, 'rows of sh-author').to.be.above(0).and.below(total);
            addFilter('user');
            cy.get(USER_FILTER).should('have.value', '');

            pickUser(AUTHOR.username);
            expectChip('user', `User: ${AUTHOR.username}`);
            waitForFilteredRows();
            expectTotal(authorTotal);
            cy.get(cellsOf('User')).should($cells => {
                const users = textsOf($cells);
                expect(users, 'User cells').not.to.be.empty;
                expect(Cypress._.uniq(users), 'User cells').to.deep.equal([AUTHOR.username]);
            });

            // The picker opens on the picked users, and its Cancel keeps the filter and drops the typed key.
            openEditor('user');
            cy.get(USER_FILTER).should('have.value', AUTHOR.username);
            cy.get(USER_FILTER).type(', root');
            openUserPicker();
            cy.get(`${PICKER_SELECTION} [data-sel-role="1-item-selected"]`, {timeout: LOAD_TIMEOUT}).should(
                'be.visible'
            );
            cy.get(`${PICKER} [data-sel-picker-dialog-action="cancel"]`).click();
            cy.get(PICKER).should('not.exist');
            expectChip('user', `User: ${AUTHOR.username}`);

            cy.get(chipClear('user')).click();
            expectAllRows();
            cy.get(chip('user')).should('not.exist');
            cy.get(CLEAR_FILTERS).should('be.disabled');
        });
    });

    it('adds the picked users to the typed user keys, and removes a user unselected in the picker', () => {
        totalsOf({userKeys: ['root']}, {userKeys: [AUTHOR.username]}).then(([rootTotal, authorTotal]) => {
            addFilter('user');
            cy.get(USER_FILTER).type('root{enter}');
            waitForFilteredRows();
            expectTotal(rootTotal);

            // The picker confirm applies the picked user, with no Apply.
            openEditor('user');
            pickUser(AUTHOR.username);
            expectChip('user', `User: root, ${AUTHOR.username}`);
            expectTotal(rootTotal + authorTotal);

            // The typed key has no node, so the picker opens on sh-author alone. The picker refuses an empty selection.
            openEditor('user');
            openUserPicker();
            cy.get(`${PICKER_SELECTION} [data-sel-role="1-item-selected"]`, {timeout: LOAD_TIMEOUT}).should(
                'be.visible'
            );
            toggleUserInPicker('root', true);
            toggleUserInPicker(AUTHOR.username, false);
            cy.get(`${PICKER_SELECTION} [data-sel-role="1-item-selected"]`).should('be.visible');
            cy.get(`${PICKER} [data-sel-picker-dialog-action="done"]`).click();
            cy.get(PICKER).should('not.exist');
            expectChip('user', 'User: root');
            expectTotal(rootTotal);
        });
    });

    it('keeps the page when the picker closes on the same users', () => {
        historyTotal(SITE_PATH, {userKeys: ['root']}).then(rootTotal => {
            expect(rootTotal, 'rows of root, more than one page').to.be.above(PAGE_SIZE);
            addFilter('user');
            pickUser('root');
            waitForFilteredRows();
            cy.get(TOTAL_ITEMS)
                .invoke('text')
                .should('match', new RegExp(`^1-${PAGE_SIZE} of ${rootTotal}$`));
            cy.get(NEXT_PAGE).click();
            cy.get(TOTAL_ITEMS)
                .invoke('text')
                .should('match', new RegExp(`^${PAGE_SIZE + 1}-\\d+ of ${rootTotal}$`));

            openEditor('user');
            openUserPicker();
            cy.get(`${PICKER_SELECTION} [data-sel-role="1-item-selected"]`, {timeout: LOAD_TIMEOUT}).should(
                'be.visible'
            );
            cy.get(`${PICKER} [data-sel-picker-dialog-action="done"]`).click();
            cy.get(PICKER).should('not.exist');
            cy.get(TABLE, {timeout: LOAD_TIMEOUT}).should('have.attr', 'aria-busy', 'false');
            cy.get(TOTAL_ITEMS)
                .invoke('text')
                .should('match', new RegExp(`^${PAGE_SIZE + 1}-\\d+ of ${rootTotal}$`));
        });
    });

    it('clears the user filter with the other filters', () => {
        addFilter('user');
        pickUser(AUTHOR.username);
        waitForFilteredRows();
        expectChip('user', `User: ${AUTHOR.username}`);

        cy.get(CLEAR_FILTERS).click();
        expectAllRows();
        cy.get(chip('user')).should('not.exist');
        cy.get(CLEAR_FILTERS).should('be.disabled');
    });

    it('clears every filter, and keeps the Date and Path chips', () => {
        typePath(TEXT_1_PATH);
        selectActions('Published');
        typeDate(DATE_TO, dayFromToday(0));
        typeDate(DATE_FROM, dayFromToday(-30));
        cy.get(TOTAL_ITEMS, {timeout: LOAD_TIMEOUT}).should($total => {
            expect(totalOf($total.text()), 'total of the filtered rows').to.be.above(0).and.below(total);
        });

        cy.get(CLEAR_FILTERS).click();
        expectAllRows();
        expectChip('date', 'Date');
        expectChip('path', 'Path');
        cy.get(chip('action')).should('not.exist');
        cy.get(chipClear('date')).should('not.exist');
        cy.get(chipClear('path')).should('not.exist');
        cy.get(CLEAR_FILTERS).should('be.disabled');
        openEditor('date');
        cy.get(DATE_FROM).should('have.value', '');
        cy.get(DATE_TO).should('have.value', '');
    });
});
