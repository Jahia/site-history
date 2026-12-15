import {addNode, createSite, deleteSite} from '@jahia/cypress';
import {
    ADD_FILTER,
    ADD_FILTER_ITEMS,
    addFilter,
    applyEditor,
    cancelEditor,
    chipButton,
    chipClear,
    editor,
    expectChip,
    LANGUAGE_ITEMS,
    selectLanguages
} from '../support/filterChips';
import {
    collectEntries,
    DEFAULT_COLUMN_LABELS,
    HistoryEntry,
    HistoryFilter,
    historyPage,
    historyTotal,
    PAGE_SIZE,
    serverNameOf,
    TEMPLATE_SET,
    waitForEntries,
    waitForStableTotal
} from '../support/siteHistory';

// A site of its own, with three languages, and a text in two of them.
const SITE_KEY = 'sh_lang';
const SITE_PATH = `/sites/${SITE_KEY}`;
const TEXT_PATH = `${SITE_PATH}/contents/sh-language-text`;
const PAGE_QUERY = 'graphql/siteHistory/historyPage.graphql';

const TABLE = '[data-sel-role="site-history-table"]';
const ROWS = `${TABLE} tbody tr`;
const TOTAL_ITEMS = `${TABLE} [data-testid="pagination-total-items"]`;
const CLEAR_FILTERS = '[data-sel-role="filter-clear"]';
const LANGUAGE_CELLS = `${ROWS} td:nth-child(${DEFAULT_COLUMN_LABELS.indexOf('Language') + 1})`;
const LOAD_TIMEOUT = 30000;

const idsInOrderOf = (entries: HistoryEntry[]) => entries.map(entry => entry.id);

const idsOf = (entries: HistoryEntry[]) => idsInOrderOf(entries).sort();

const textsOf = ($elements: JQuery<HTMLElement>) =>
    Cypress.$.makeArray($elements).map(element => (element.textContent ?? '').trim());

const filteredEntries = (filter: HistoryFilter): Cypress.Chainable<HistoryEntry[]> =>
    historyTotal(SITE_PATH, filter).then(count =>
        collectEntries(SITE_PATH, () => false, filter).then(entries => {
            expect(entries, `rows read for ${JSON.stringify(filter)}, against totalCount`).to.have.length(count);
            return entries;
        })
    );

const expectTotal = (expected: number) =>
    cy
        .get(TOTAL_ITEMS, {timeout: LOAD_TIMEOUT})
        .invoke('text')
        .should('match', new RegExp(` of ${expected}$`));

const waitForFilteredRows = () => {
    cy.get(CLEAR_FILTERS).should('not.be.disabled');
    cy.get(TABLE, {timeout: LOAD_TIMEOUT}).should('have.attr', 'aria-busy', 'false');
};

describe('Site history Language filter', () => {
    // Every row of the site, read once its history stops growing.
    let all: HistoryEntry[];
    const rowsOf = (...languages: (string | null)[]) => all.filter(entry => languages.includes(entry.language));

    before(() => {
        deleteSite(SITE_KEY);
        createSite(SITE_KEY, {
            templateSet: TEMPLATE_SET,
            serverName: serverNameOf(SITE_KEY),
            locale: 'en',
            languages: 'en,fr,de'
        });
        addNode({
            parentPathOrId: `${SITE_PATH}/contents`,
            name: 'sh-language-text',
            primaryNodeType: 'jnt:text',
            properties: [
                {name: 'text', value: 'Site history text in English', language: 'en'},
                {name: 'text', value: 'Texte de Site history en français', language: 'fr'}
            ]
        });
        waitForEntries(
            TEXT_PATH,
            entries => ['en', 'fr', null].every(language => entries.some(entry => entry.language === language)),
            `The history of ${TEXT_PATH} has no row in English, in French or shared by all languages`
        );
        waitForStableTotal(SITE_PATH).then(total =>
            collectEntries(SITE_PATH, () => false).then(entries => {
                expect(entries, 'rows of the site').to.have.length(total);
                all = entries;
            })
        );
    });

    after(() => {
        if (Cypress.env('SITE_HISTORY_KEEP_SITES') !== true) {
            deleteSite(SITE_KEY);
        }
    });

    describe('the GraphQL filter', () => {
        it('keeps the rows of one language, and only them', () => {
            expect(rowsOf('fr'), 'French rows of the site').not.to.be.empty;
            filteredEntries({languages: ['fr']}).then(entries => {
                expect(idsOf(entries), 'rows of the French filter').to.deep.equal(idsOf(rowsOf('fr')));
            });
        });

        it('keeps the rows shared by all languages, and only them', () => {
            expect(rowsOf(null), 'shared rows of the site').not.to.be.empty;
            filteredEntries({sharedByAllLanguages: true}).then(entries => {
                expect(idsOf(entries), 'rows of the shared filter').to.deep.equal(idsOf(rowsOf(null)));
            });
        });

        it('keeps the rows of a language and the shared rows together', () => {
            filteredEntries({languages: ['fr'], sharedByAllLanguages: true}).then(entries => {
                expect(idsOf(entries), 'rows of French and shared').to.deep.equal(idsOf(rowsOf('fr', null)));
            });
            filteredEntries({languages: ['en', 'fr']}).then(entries => {
                expect(idsOf(entries), 'rows of English and French').to.deep.equal(idsOf(rowsOf('en', 'fr')));
            });
        });

        it('keeps no row for a language of the site with no row', () => {
            historyTotal(SITE_PATH, {languages: ['de']}).then(count => {
                expect(count, 'German rows').to.equal(0);
            });
        });

        it('reads _ and % in a language as characters, not as wildcards', () => {
            ['f_', 'f%', '%'].forEach(language =>
                historyTotal(SITE_PATH, {languages: [language]}).then(count => {
                    expect(count, `rows of the language "${language}"`).to.equal(0);
                })
            );
        });

        it('reads no language and sharedByAllLanguages false as no language filter', () => {
            historyTotal(SITE_PATH, {languages: ['', ' '], sharedByAllLanguages: false}).then(count => {
                expect(count, 'rows with no language filter').to.equal(all.length);
            });
        });

        it('accepts 100 languages and refuses 101', () => {
            const languages = Array.from({length: 101}, (_, index) => `l${index + 1}`);
            historyTotal(SITE_PATH, {languages: languages.slice(0, 100)}).then(count => {
                expect(count, 'rows of 100 unknown languages').to.equal(0);
            });
            cy.apollo({
                queryFile: PAGE_QUERY,
                variables: {path: SITE_PATH, offset: 0, limit: 1, filter: {languages}},
                errorPolicy: 'all'
            }).then(result => {
                const messages = (result.errors ?? []).map(error => error.message).join('\n');
                expect(messages, 'error for 101 languages').to.match(/languages must hold at most 100 values, got 101/);
            });
        });

        it('counts and pages the rows of the Language filter', () => {
            const filter: HistoryFilter = {languages: ['fr'], sharedByAllLanguages: true};
            // The rows come newest first, in the order of the unfiltered rows.
            const expectedIds = idsInOrderOf(rowsOf('fr', null));
            const pagedIds: string[] = [];
            historyTotal(SITE_PATH, filter).then(count => {
                expect(count, 'totalCount of French and shared').to.equal(expectedIds.length);
            });
            [0, 2].forEach(offset =>
                historyPage(SITE_PATH, offset, 2, {filter}).then(page => {
                    pagedIds.push(...idsInOrderOf(page.entries));
                })
            );
            cy.then(() => {
                expect(pagedIds, 'rows of pages 1 and 2').to.deep.equal(expectedIds.slice(0, 4));
            });
        });
    });

    describe('the Language chip', () => {
        beforeEach(() => {
            cy.login();
            cy.visit(`/jahia/jcontent/${SITE_KEY}/en/apps/siteHistory`);
            cy.get(ROWS, {timeout: LOAD_TIMEOUT}).should('have.length', Math.min(all.length, PAGE_SIZE));
            expectTotal(all.length);
        });

        it('offers Language in Add filter, and lists the site languages then Shared by all languages', () => {
            cy.get(ADD_FILTER).click();
            cy.get(`${ADD_FILTER_ITEMS}[data-sel-filter="language"]`).should('have.text', 'Language');
            cy.get(`${ADD_FILTER_ITEMS}[data-sel-filter="language"]`).click();
            cy.get(editor('language')).should('be.visible');
            cy.get(`${editor('language')} ${LANGUAGE_ITEMS}`).should($items => {
                expect(textsOf($items), 'values of the Language editor').to.deep.equal([
                    'English',
                    'French',
                    'German',
                    'Shared by all languages'
                ]);
            });
            cancelEditor('language');
        });

        it('lists the rows of the picked language', () => {
            selectLanguages('French');
            expectChip('language', 'Language: French');
            waitForFilteredRows();
            expectTotal(rowsOf('fr').length);
            cy.get(LANGUAGE_CELLS).should($cells => {
                expect(Cypress._.uniq(textsOf($cells)), 'Language cells').to.deep.equal(['FR']);
            });
        });

        it('names the picked values in the chip, and lists the rows of French and the shared rows', () => {
            selectLanguages('Shared by all languages', 'French');
            expectChip('language', 'Language: French, Shared by all languages');
            waitForFilteredRows();
            expectTotal(rowsOf('fr', null).length);
            cy.get(LANGUAGE_CELLS).should($cells => {
                expect(Cypress._.uniq(textsOf($cells)).sort(), 'Language cells').to.deep.equal(['', 'FR']);
            });
        });

        it('applies an untick on Apply, and clears the filter with the close button of the chip', () => {
            selectLanguages('French', 'English');
            expectChip('language', 'Language: English, French');
            cy.get(chipButton('language')).click();
            cy.contains(`${editor('language')} ${LANGUAGE_ITEMS}`, /^English$/).click();
            // The untick stays in the draft until Apply.
            expectChip('language', 'Language: English, French');
            applyEditor('language');
            expectChip('language', 'Language: French');
            waitForFilteredRows();
            expectTotal(rowsOf('fr').length);
            cy.get(chipClear('language')).click();
            cy.get(chipButton('language')).should('not.exist');
            expectTotal(all.length);
        });

        it('keeps the Language chip in the row with no value while its editor is open', () => {
            addFilter('language');
            cy.get(chipButton('language')).should('have.text', 'Language');
            cancelEditor('language');
            cy.get(chipButton('language')).should('not.exist');
        });
    });
});
