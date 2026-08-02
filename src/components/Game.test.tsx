// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Game } from './Game';
import { createGame } from '../game/reducer';
import { loadGames, saveGame } from '../game/storage';

/**
 * Drives the island through the DOM. The build alone cannot catch a dead
 * button: the island renders a placeholder during SSR, so no screen below
 * setup is ever exercised at build time.
 */

let host: HTMLElement;

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState({}, '', '/game');
  host = document.createElement('div');
  document.body.appendChild(host);
});

afterEach(() => {
  render(null, host);
  host.remove();
});

const all = (selector: string) => Array.from(host.querySelectorAll(selector));
const one = (selector: string) => host.querySelector(selector);

function byText<T extends Element>(selector: string, text: string): T {
  const match = all(selector).find((element) => (element.textContent ?? '').includes(text));
  if (!match) {
    throw new Error(
      `Hittade ingen ${selector} med "${text}". Fanns: ${all(selector)
        .map((element) => element.textContent?.trim())
        .join(' | ')}`,
    );
  }
  return match as T;
}

const fire = (element: Element, type: string) =>
  act(() => {
    element.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
  });

function typeInto(input: HTMLInputElement, value: string) {
  input.value = value;
  fire(input, 'input');
}

/** Click a row's + button `times` times. Rows are in seating order. */
function bump(rowIndex: number, times: number) {
  for (let click = 0; click < times; click++) {
    const plus = all('.prow')[rowIndex]!.querySelectorAll('.stepper button')[1]!;
    fire(plus, 'click');
  }
}

function mount() {
  act(() => {
    render(<Game />, host);
  });
}

function startGame(names: string[]) {
  mount();
  const inputs = all('input[type=text]') as HTMLInputElement[];
  while (all('input[type=text]').length < names.length) {
    fire(byText('button', 'Lägg till spelare'), 'click');
  }
  (all('input[type=text]') as HTMLInputElement[]).forEach((input, index) => typeInto(input, names[index]!));
  fire(one('form')!, 'submit');
  return inputs;
}

describe('setup screen', () => {
  it('shows two empty player fields and a disabled start button', () => {
    mount();
    expect(all('input[type=text]')).toHaveLength(2);
    expect(byText<HTMLButtonElement>('button', 'Starta spelet').disabled).toBe(true);
  });

  it('enables the start button once two names are filled in', () => {
    mount();
    const inputs = all('input[type=text]') as HTMLInputElement[];
    typeInto(inputs[0]!, 'Anna');
    expect(byText<HTMLButtonElement>('button', 'Starta spelet').disabled).toBe(true);
    typeInto(inputs[1]!, 'Björn');
    expect(byText<HTMLButtonElement>('button', 'Starta spelet').disabled).toBe(false);
  });

  it('starts the game when the start button is pressed', () => {
    startGame(['Anna', 'Björn']);
    expect(host.textContent).toContain('Runda 1 av 10');
    expect(host.textContent).toContain('Lägg bud');
    expect(all('.prow')).toHaveLength(2);
  });

  it('persists the new game and puts its id in the url', () => {
    startGame(['Anna', 'Björn']);
    const saved = loadGames();
    expect(saved).toHaveLength(1);
    expect(saved[0]!.players.map((player) => player.name)).toEqual(['Anna', 'Björn']);
    expect(window.location.search).toBe(`?id=${saved[0]!.id}`);
  });

  it('caps the table at seven players', () => {
    mount();
    for (let index = 0; index < 10; index++) {
      const add = byText<HTMLButtonElement>('button', 'Lägg till spelare');
      if (add.disabled) break;
      fire(add, 'click');
    }
    expect(all('input[type=text]')).toHaveLength(7);
    expect(byText<HTMLButtonElement>('button', 'Lägg till spelare').disabled).toBe(true);
  });
});

describe('playing a round', () => {
  it('walks bidding to result to the next round', () => {
    startGame(['Anna', 'Björn']);

    bump(0, 3); // Anna bids 3
    bump(1, 2); // Björn bids 2
    expect(host.textContent).toContain('Bud: 5 av 10 stick');

    fire(byText('button', 'Spela rundan'), 'click');
    expect(host.textContent).toContain('Hur många stick tog var och en?');

    // Anna made it; Björn's tricks are forced by the round total.
    fire(all('.prow')[0]!.querySelector('.verdict button')!, 'click');
    expect(host.textContent).toContain('Stick: 10 av 10');

    fire(byText('button', 'Klar med rundan'), 'click');
    expect(host.textContent).toContain('Runda 2 av 10');
  });

  it('blocks nothing but warns when the tricks do not add up', () => {
    startGame(['Anna', 'Björn']);
    bump(0, 3);
    bump(1, 2);
    fire(byText('button', 'Spela rundan'), 'click');

    bump(0, 1);
    bump(1, 1); // forced fill would need both blank; set both by hand
    expect(host.textContent).toContain('Summan stämmer inte');
    expect(byText<HTMLButtonElement>('button', 'Klar med rundan').disabled).toBe(false);
  });

  it('records the round on the score sheet', () => {
    startGame(['Anna', 'Björn']);
    bump(0, 3);
    bump(1, 2);
    fire(byText('button', 'Spela rundan'), 'click');
    fire(all('.prow')[0]!.querySelector('.verdict button')!, 'click');
    fire(byText('button', 'Klar med rundan'), 'click');

    fire(byText('button', 'Protokoll'), 'click');
    const totals = all('.sheet tfoot td').map((cell) => cell.textContent?.trim());
    expect(totals[1]).toContain('13'); // Anna: bid 3, took 3
    expect(totals[2]).toContain('0'); // Björn: bid 2, took 7
    expect(totals[2]).toContain('1 plump');
    expect(all('.cell--plump')).toHaveLength(1);
  });
});

describe('resuming', () => {
  it('loads a saved game from the id in the url', () => {
    const saved = createGame({ names: ['Cissi', 'David', 'Eva'] });
    saveGame(saved);
    window.history.replaceState({}, '', `/game?id=${saved.id}`);

    mount();

    expect(host.textContent).toContain('Runda 1 av 10');
    expect(host.textContent).toContain('Cissi');
    expect(host.textContent).toContain('Eva');
    expect(all('.prow')).toHaveLength(3);
  });

  it('falls back to setup when the id is unknown', () => {
    window.history.replaceState({}, '', '/game?id=nope');
    mount();
    expect(host.textContent).toContain('Nytt spel');
  });

  it('keeps a part-entered round after a remount', () => {
    startGame(['Anna', 'Björn']);
    bump(0, 4);

    const id = loadGames()[0]!.id;
    render(null, host);
    window.history.replaceState({}, '', `/game?id=${id}`);
    mount();

    const value = all('.prow')[0]!.querySelector('.stepper__value')!.textContent;
    expect(value).toBe('4');
  });
});
