import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const filterScript = readFileSync(new URL('../assets/project-filter.js', import.meta.url), 'utf8');
const setup = () => {
    const controls = new Map();
    const card = (text, type, status) => ({ dataset: { projectSearch: text, projectType: type, projectStatus: status } });
    const cards = [card('Simulação\n de rádio Android', 'game', 'active'), card('Ferramenta desktop', 'tool', 'public')];
    const listeners = {};
    for (const [selector, key, value] of [
        ['[data-project-search-input]', 'search', ''],
        ['[data-project-type-filter]', 'type', 'all'],
        ['[data-project-status-filter]', 'status', 'all'],
    ]) {
        controls.set(selector, { value, addEventListener: (_, update) => { listeners[key] = update; } });
    }
    controls.set('[data-project-count]', { dataset: { singular: 'projeto exibido', plural: 'projetos exibidos' } });
    controls.set('[data-project-empty]', {});
    const catalog = { querySelector: (selector) => controls.get(selector), querySelectorAll: () => cards };
    runInNewContext(filterScript, { document: { querySelectorAll: () => [catalog] } });
    return { controls, cards, listeners };
};

test('whitespace-only queries reset the filter; accents and repeated whitespace match', () => {
    const { controls, cards, listeners } = setup();
    const input = controls.get('[data-project-search-input]');
    input.value = '  SIMULACAO  de\tRADIO  ';
    listeners.search();
    assert.deepEqual(cards.map((card) => card.hidden), [false, true]);
    assert.equal(controls.get('[data-project-count]').textContent, '1 projeto exibido');
    input.value = ' \t ';
    listeners.search();
    assert.deepEqual(cards.map((card) => card.hidden), [false, false]);
});

test('search uses precomputed metadata and still combines type and status', () => {
    const { controls, cards, listeners } = setup();
    Object.defineProperty(cards[0].dataset, 'projectSearch', { get() { throw new Error('Search metadata read again'); } });
    controls.get('[data-project-search-input]').value = 'Android ';
    listeners.search();
    controls.get('[data-project-type-filter]').value = 'tool';
    listeners.type();
    assert.deepEqual(cards.map((card) => card.hidden), [true, true]);
    assert.equal(controls.get('[data-project-empty]').hidden, false);
    controls.get('[data-project-type-filter]').value = 'game';
    listeners.type();
    controls.get('[data-project-status-filter]').value = 'public';
    listeners.status();
    assert.deepEqual(cards.map((card) => card.hidden), [true, true]);
    controls.get('[data-project-status-filter]').value = 'active';
    listeners.status();
    assert.deepEqual(cards.map((card) => card.hidden), [false, true]);
    assert.equal(controls.get('[data-project-empty]').hidden, true);
});
