import {addNode, deleteNode, setNodeProperty, uploadFile} from '@jahia/cypress';
import {
    COLUMNS_STORAGE_KEY,
    CONTENT_FOLDER_PATH,
    nodeUuid,
    SITE_KEY,
    SITE_PATH,
    waitForAction,
    waitForStableTotal
} from '../support/siteHistory';

const TABLE = '[data-sel-role="site-history-table"]';
const ROWS = `${TABLE} tbody tr`;
const ACTIONS = '[data-sel-role="row-actions"]';
const EYE = '[data-sel-role="row-action-eye"]';
const MORE = '[data-sel-role="row-action-more"]';
const MENU = '[data-sel-role="row-actions-menu"]';
const MENU_ITEMS = `${MENU} [role="menuitem"]`;
const SIDE_PANEL = '[data-sel-role="side-panel"]';
const SIDE_PANEL_TABS = '[data-sel-role="side-panel-tabs"]';
const SIDE_PANEL_CLOSE = '[data-sel-role="side-panel-close"]';
const CONTENT_EDITOR = '[aria-labelledby="dialog-content-editor"]';
const JCONTENT_ROWS = '[data-cm-role="table-content-list"] [data-cm-role="table-content-list-row"]';
const LOAD_TIMEOUT = 30000;
const ROW_ACTION_QUERIES = ['siteHistoryLocate', 'siteHistoryRowNode'];
const MENU_LABELS = ['Open in side panel', 'Edit', 'Locate in jContent'];
const PANEL_TABS = ['Preview', 'Details', 'History', 'Usages'];
const MISSING = 'This content no longer exists';

const AREA_PATH = `${SITE_PATH}/home/sh-actions-area`;
const PAGE_TEXT_PATH = `${AREA_PATH}/sh-actions-text`;
const FOLDER_TEXT_PATH = `${CONTENT_FOLDER_PATH}/sh-actions-text`;
const FRENCH_PATH = `${FOLDER_TEXT_PATH}/j:translation_fr`;
const FILE_NAME = 'sh-actions.txt';
const FILE_PATH = `${SITE_PATH}/files/${FILE_NAME}`;
const DELETED_PATH = `${CONTENT_FOLDER_PATH}/sh-actions-deleted`;
const HISTORY_PATHNAME = `/jahia/jcontent/${SITE_KEY}/en/apps/siteHistory`;

type Operation = {operationName?: string; variables?: Record<string, unknown>};

// The GraphQL client can batch operations, so a request body is an operation or a list of operations.
const operationsOf = (body: Operation | Operation[]): Operation[] => (Array.isArray(body) ? body : [body]);

const textNode = (name: string) => ({
    name,
    primaryNodeType: 'jnt:text',
    properties: [{name: 'text', value: `Text ${name}`, language: 'en'}]
});

const textsOf = ($elements: JQuery<HTMLElement>) =>
    Cypress.$.makeArray($elements).map(element => (element.textContent ?? '').trim());

const boxOf = (element: Element): DOMRect => element.getBoundingClientRect();

// The Path cell holds the full path in a bdi, and the newest row of a node comes first.
const rowOf = (path: string) =>
    cy
        .get(ROWS, {timeout: LOAD_TIMEOUT})
        .filter((_, row) => Cypress.$(row).find('bdi').text() === path)
        .first();

const actionsOf = (path: string) => rowOf(path).find(ACTIONS);

// The eye and the ⋮ sit side by side inside the actions cell, the eye on the left, with no gap.
const expectEyeBesideMore = (path: string) =>
    actionsOf(path).should($cell => {
        const cell = boxOf($cell[0]);
        const eye = boxOf($cell.find(EYE)[0]);
        const more = boxOf($cell.find(MORE)[0]);
        expect(eye.left, 'left edge of the eye').to.be.at.least(cell.left);
        expect(eye.right, 'right edge of the eye').to.be.closeTo(more.left, 0.5);
        expect(more.right, 'right edge of the ⋮').to.be.at.most(cell.right);
        expect(eye.top + eye.height / 2, 'middle of the eye').to.be.closeTo(more.top + more.height / 2, 1);
    });

const openMenuOf = (path: string) => {
    actionsOf(path).find(MORE).click();
    cy.get(MENU).should('be.visible');
};

const chooseInMenu = (path: string, label: string) => {
    openMenuOf(path);
    cy.contains(MENU_ITEMS, label).click();
};

const openPanelWithEye = (path: string) => {
    rowOf(path).realHover({scrollBehavior: 'center'});
    actionsOf(path).find(EYE).should('be.visible').click({scrollBehavior: false});
    cy.get(SIDE_PANEL, {timeout: LOAD_TIMEOUT}).should('be.visible');
};

const visitHistory = () =>
    cy.visit(HISTORY_PATHNAME, {
        onBeforeLoad(win) {
            win.localStorage.removeItem(COLUMNS_STORAGE_KEY);
        }
    });

const jcontentState = () => cy.window().its('jahia.reduxStore').invoke('getState').its('jcontent');

const expectSelection = (path: string | null) =>
    jcontentState().should(state => {
        expect(state.sidePanelSelection ?? null, 'side panel selection').to.equal(path);
    });

const interceptEditForm = () =>
    cy.intercept('POST', '**/modules/graphql', request => {
        if (operationsOf(request.body).some(operation => operation.operationName === 'editForm')) {
            request.alias = 'editForm';
        }
    });

const expectEditForm = (uuid: string, language: string) =>
    cy.wait('@editForm', {timeout: LOAD_TIMEOUT}).then(({request}) => {
        const form = operationsOf(request.body).find(operation => operation.operationName === 'editForm');
        expect(form.variables.uuid, 'uuid of the edited node').to.equal(uuid);
        expect(form.variables.language, 'language of the editor').to.equal(language);
    });

// The computed style of the rows of the jContent table, of their cells and of the content of the cells.
const STYLE_PROPERTIES = [
    'display',
    'flex-wrap',
    'flex-direction',
    'align-items',
    'height',
    'padding-top',
    'padding-left',
    'font-family',
    'font-size',
    'line-height',
    'color',
    'background-color',
    'border-bottom-width',
    'border-bottom-color'
];

const tableStyles = (): Cypress.Chainable<string[]> =>
    cy.get(JCONTENT_ROWS, {timeout: LOAD_TIMEOUT}).then($rows =>
        $rows
            .toArray()
            .flatMap(row => [row, ...Array.from(row.querySelectorAll('td, td *'))])
            .map(element => {
                const style = element.ownerDocument.defaultView.getComputedStyle(element);
                return STYLE_PROPERTIES.map(property => style.getPropertyValue(property)).join('|');
            })
    );

// A click on an accordion of jContent dispatches this action, and the page stays loaded.
const goTo = (mode: string, path: string) =>
    cy
        .window()
        .its('jahia')
        .then(jahia => {
            const goto = jahia.uiExtender.registry.get('redux-action', 'jcontentGoto');
            jahia.reduxStore.dispatch(goto.action({site: SITE_KEY, mode, path}));
        });

describe('Site history row actions', () => {
    before(() => {
        addNode({
            parentPathOrId: `${SITE_PATH}/home`,
            name: 'sh-actions-area',
            primaryNodeType: 'jnt:contentList',
            children: [textNode('sh-actions-text')]
        });
        addNode({parentPathOrId: CONTENT_FOLDER_PATH, ...textNode('sh-actions-text')});
        uploadFile('files/locate.txt', `${SITE_PATH}/files`, FILE_NAME, 'text/plain');
        addNode({parentPathOrId: CONTENT_FOLDER_PATH, ...textNode('sh-actions-deleted')});

        [PAGE_TEXT_PATH, FOLDER_TEXT_PATH, FILE_PATH, DELETED_PATH].forEach(path =>
            nodeUuid(path).then(uuid => waitForAction(path, [uuid], 'created'))
        );
        // A French value writes the rows of the translation node j:translation_fr.
        setNodeProperty(FOLDER_TEXT_PATH, 'text', 'Texte sh-actions-text', 'fr');
        nodeUuid(FRENCH_PATH).then(uuid => waitForAction(FRENCH_PATH, [uuid], 'created'));
        deleteNode(DELETED_PATH);
        waitForStableTotal(SITE_PATH);
    });

    beforeEach(() => {
        cy.login();
    });

    it('shows a vertical ⋮ button on every row, and sends no query before an action', () => {
        const queries: string[] = [];
        cy.intercept('POST', '**/modules/graphql', request => {
            operationsOf(request.body)
                .filter(operation => ROW_ACTION_QUERIES.includes(operation.operationName))
                .forEach(operation => queries.push(operation.operationName));
        });
        visitHistory();
        cy.get(ROWS, {timeout: LOAD_TIMEOUT}).then($rows => {
            cy.get(`${ROWS} ${ACTIONS} ${MORE}`).should('have.length', $rows.length);
        });
        cy.get(`${ROWS} ${ACTIONS} ${MORE} svg path`)
            .first()
            .then($path => {
                const dots = ($path[0] as unknown as SVGGraphicsElement).getBBox();
                expect(dots.height, 'height of the dots').to.be.above(dots.width * 2);
            });
        cy.get(`${TABLE} thead th`).last().should('have.text', '');
        cy.then(() => expect(queries, 'row action queries on load').to.be.empty);
    });

    it('sizes the actions as the Search & Replace results do: a 92px cell, big buttons, no separator', () => {
        visitHistory();
        rowOf(FOLDER_TEXT_PATH).realHover({scrollBehavior: 'center'});
        actionsOf(FOLDER_TEXT_PATH).find(EYE).should('be.visible');
        actionsOf(FOLDER_TEXT_PATH).should($cell => {
            const cell = boxOf($cell[0]);
            expect(cell.width, 'width of the cell').to.be.closeTo(92, 0.5);
            expect(getComputedStyle($cell[0]).boxShadow, 'line on the left of the cell').to.equal('none');
            // A big moonstone icon button is 32px high, and its padding and border make it 34px wide.
            [EYE, MORE].forEach(button => {
                const $button = $cell.find(button);
                const icon = boxOf($button.find('svg')[0]);
                expect(boxOf($button[0]).height, `height of ${button}`).to.be.closeTo(32, 0.5);
                expect(icon.width, `width of the icon of ${button}`).to.be.closeTo(16, 0.5);
                expect(icon.height, `height of the icon of ${button}`).to.be.closeTo(16, 0.5);
            });
            expect(cell.right - boxOf($cell.find(MORE)[0]).right, 'space right of the ⋮').to.be.closeTo(16, 0.5);
        });
        expectEyeBesideMore(FOLDER_TEXT_PATH);
        cy.get(`${TABLE} thead th`)
            .last()
            .should($header => {
                expect(boxOf($header[0]).width, 'width of the header cell').to.be.closeTo(92, 0.5);
            });
        // The 32px buttons fit in the dense row.
        rowOf(FOLDER_TEXT_PATH).should($row => {
            const row = boxOf($row[0]);
            const more = boxOf($row.find(MORE)[0]);
            expect(more.top, 'top of the ⋮').to.be.at.least(row.top - 0.5);
            expect(more.bottom, 'bottom of the ⋮').to.be.at.most(row.bottom + 0.5);
        });
    });

    it('keeps the actions at the right edge of the table while it scrolls sideways', () => {
        visitHistory();
        const expectAtRightEdge = (when: string) =>
            cy.get(TABLE).then($paper => {
                const paper = $paper[0];
                const right = boxOf(paper).left + paper.clientLeft + paper.clientWidth;
                const cell = $paper.find(`tbody tr ${ACTIONS}`)[0];
                expect(boxOf(cell).right, `right edge of the actions ${when}`).to.be.closeTo(right, 1);
            });
        cy.get(ROWS, {timeout: LOAD_TIMEOUT}).should('have.length.greaterThan', 0);
        cy.get(TABLE).should($paper => {
            expect($paper[0].scrollWidth, 'width of the table').to.be.above($paper[0].clientWidth);
        });
        expectAtRightEdge('before a scroll');
        cy.get(TABLE).scrollTo('center', {ensureScrollable: false});
        expectAtRightEdge('in the middle of the table');
        cy.get(TABLE).scrollTo('right', {ensureScrollable: false});
        expectAtRightEdge('at the end of the table');
    });

    it('shows the eye while the pointer is over the row or a control of the row has the keyboard focus', () => {
        // The pointer stays where an earlier test left it, so it leaves the rows first.
        const movePointerOffTheRows = () => cy.get('[data-sel-role="site-history"] header').first().realHover();
        visitHistory();
        movePointerOffTheRows();
        actionsOf(FOLDER_TEXT_PATH).find(EYE).should('not.be.visible');
        // The ⋮ keeps its place in the cell whether the eye shows or not.
        const offsetOfMore = ($cell: JQuery<HTMLElement>) => boxOf($cell[0]).right - boxOf($cell.find(MORE)[0]).right;
        actionsOf(FOLDER_TEXT_PATH).then($cell => {
            const before = offsetOfMore($cell);
            rowOf(FOLDER_TEXT_PATH).realHover({scrollBehavior: 'center'});
            actionsOf(FOLDER_TEXT_PATH).find(EYE).should('be.visible');
            expectEyeBesideMore(FOLDER_TEXT_PATH);
            actionsOf(FOLDER_TEXT_PATH).should($hovered => {
                expect(offsetOfMore($hovered), 'offset of the ⋮ on hover').to.be.closeTo(before, 0.5);
            });
        });
        movePointerOffTheRows();
        actionsOf(FOLDER_TEXT_PATH).find(EYE).should('not.be.visible');

        // Shift+Tab from the next row reaches the ⋮ button, as the hidden eye takes no focus.
        rowOf(FOLDER_TEXT_PATH).next().focus();
        cy.realPress(['Shift', 'Tab']);
        cy.focused().should('have.attr', 'data-sel-role', 'row-action-more');
        actionsOf(FOLDER_TEXT_PATH).find(EYE).should('be.visible');
    });

    it('opens the side panel beside the table, with the tabs of jContent', () => {
        visitHistory();
        openPanelWithEye(FOLDER_TEXT_PATH);
        expectSelection(FOLDER_TEXT_PATH);
        cy.get(SIDE_PANEL_TABS)
            .find('[role="tab"], button')
            .should($tabs => {
                PANEL_TABS.forEach(tab => expect(textsOf($tabs), 'tabs of the side panel').to.include(tab));
            });
        cy.get(TABLE).then($paper => {
            cy.get(SIDE_PANEL).should($panel => {
                expect(boxOf($panel[0]).left, 'left edge of the panel').to.be.at.least(boxOf($paper[0]).right - 1);
            });
        });
        rowOf(FOLDER_TEXT_PATH).should('have.attr', 'aria-selected', 'true');

        // The table is narrow beside the panel, and the eye of a row still covers no other cell.
        // The middle of a wide row lies under the panel, so the pointer goes to the actions cell, which stays in view.
        actionsOf(PAGE_TEXT_PATH).realHover({scrollBehavior: 'center'});
        actionsOf(PAGE_TEXT_PATH).find(EYE).should('be.visible');
        expectEyeBesideMore(PAGE_TEXT_PATH);

        cy.get(SIDE_PANEL_CLOSE).click();
        cy.get(SIDE_PANEL).should('not.exist');
        expectSelection(null);
    });

    it('lists Open in side panel, Edit and Locate in jContent in the ⋮ menu', () => {
        visitHistory();
        openMenuOf(FOLDER_TEXT_PATH);
        cy.get(MENU_ITEMS).should($items => {
            expect(textsOf($items), 'menu items').to.deep.equal(MENU_LABELS);
            expect($items.filter('[aria-disabled="true"]'), 'disabled items').to.have.length(0);
        });
        cy.contains(MENU_ITEMS, 'Open in side panel').click();
        cy.get(SIDE_PANEL, {timeout: LOAD_TIMEOUT}).should('be.visible');
        expectSelection(FOLDER_TEXT_PATH);
    });

    it('opens the content node of a translation row in the side panel', () => {
        visitHistory();
        openPanelWithEye(FRENCH_PATH);
        expectSelection(FOLDER_TEXT_PATH);
    });

    // The side panel loads an edit form of its own, so this test opens no panel.
    it('edits the content node of a translation row in the language of the row', () => {
        visitHistory();
        interceptEditForm();
        chooseInMenu(FRENCH_PATH, 'Edit');
        nodeUuid(FOLDER_TEXT_PATH).then(uuid => expectEditForm(uuid, 'fr'));
        cy.get(CONTENT_EDITOR, {timeout: LOAD_TIMEOUT}).should('be.visible');
        cy.location('pathname').should('equal', HISTORY_PATHNAME);
    });

    it('edits a node in the language of jContent when the row names no language', () => {
        visitHistory();
        interceptEditForm();
        chooseInMenu(FOLDER_TEXT_PATH, 'Edit');
        nodeUuid(FOLDER_TEXT_PATH).then(uuid => expectEditForm(uuid, 'en'));
        cy.get(CONTENT_EDITOR, {timeout: LOAD_TIMEOUT}).should('be.visible');
    });

    it('locates the content node of a translation row in its content folder', () => {
        visitHistory();
        chooseInMenu(FRENCH_PATH, 'Locate in jContent');
        cy.location('pathname', {timeout: LOAD_TIMEOUT}).should(
            'equal',
            `/jahia/jcontent/${SITE_KEY}/en/content-folders/contents/sh-content`
        );
        expectSelection(FOLDER_TEXT_PATH);
        jcontentState().its('openPaths').should('include', CONTENT_FOLDER_PATH);
    });

    it('locates a text in a page on the page', () => {
        visitHistory();
        chooseInMenu(PAGE_TEXT_PATH, 'Locate in jContent');
        cy.location('pathname', {timeout: LOAD_TIMEOUT}).should('equal', `/jahia/jcontent/${SITE_KEY}/en/pages/home`);
        expectSelection(PAGE_TEXT_PATH);
    });

    it('locates a file in its media folder', () => {
        visitHistory();
        chooseInMenu(FILE_PATH, 'Locate in jContent');
        cy.location('pathname', {timeout: LOAD_TIMEOUT}).should('equal', `/jahia/jcontent/${SITE_KEY}/en/media/files`);
        expectSelection(FILE_PATH);
    });

    it('keeps the selection of a Locate on the node that the side panel shows', () => {
        visitHistory();
        openPanelWithEye(FOLDER_TEXT_PATH);
        chooseInMenu(FOLDER_TEXT_PATH, 'Locate in jContent');
        cy.location('pathname', {timeout: LOAD_TIMEOUT}).should(
            'equal',
            `/jahia/jcontent/${SITE_KEY}/en/content-folders/contents/sh-content`
        );
        expectSelection(FOLDER_TEXT_PATH);
    });

    it('closes the side panel that it opened when the page goes', () => {
        visitHistory();
        openPanelWithEye(FOLDER_TEXT_PATH);
        goTo('content-folders', CONTENT_FOLDER_PATH);
        cy.get(TABLE).should('not.exist');
        expectSelection(null);
    });

    it('leaves the style of the jContent table as a fresh page shows it', () => {
        cy.visit(`/jahia/jcontent/${SITE_KEY}/en/content-folders/contents/sh-content`);
        tableStyles().then(fresh => {
            goTo('apps', '/siteHistory');
            cy.get(ROWS, {timeout: LOAD_TIMEOUT}).should('have.length.greaterThan', 0);
            goTo('content-folders', CONTENT_FOLDER_PATH);
            cy.get(TABLE).should('not.exist');
            tableStyles().should('deep.equal', fresh);
        });
    });

    it('shows no eye on a deleted node, and disables the items of its menu', () => {
        visitHistory();
        actionsOf(DELETED_PATH).should('have.attr', 'data-sel-state', 'missing');
        rowOf(DELETED_PATH).realHover({scrollBehavior: 'center'});
        actionsOf(DELETED_PATH).find(EYE).should('not.exist');
        openMenuOf(DELETED_PATH);
        cy.get(`${MENU} [data-sel-role="row-action-missing"]`).should('have.text', MISSING);
        cy.get(MENU_ITEMS).should($items => {
            expect(textsOf($items), 'menu items').to.deep.equal(MENU_LABELS);
            expect($items.filter('[aria-disabled="true"]'), 'disabled items').to.have.length(MENU_LABELS.length);
        });
        cy.contains(MENU_ITEMS, 'Locate in jContent').click({force: true});
        cy.location('pathname').should('equal', HISTORY_PATHNAME);
        cy.get(SIDE_PANEL).should('not.exist');
    });
});
