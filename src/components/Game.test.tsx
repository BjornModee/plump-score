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
    expect(host.textContent).toContain('Runda 1 av 19');
    expect(host.textContent).toContain('Bud: 0 av 10 stick');
    expect(all('.prow')).toHaveLength(2);
  });

  it('persists the new game and puts its id in the url', () => {
    startGame(['Anna', 'Björn']);
    const saved = loadGames();
    expect(saved).toHaveLength(1);
    expect(saved[0]!.players.map((player) => player.name)).toEqual(['Anna', 'Björn']);
    expect(window.location.search).toBe(`?id=${saved[0]!.id}`);
  });

  it('caps the table where the deck runs out, at 52 players', () => {
    mount();
    for (let index = 0; index < 60; index++) {
      const add = byText<HTMLButtonElement>('button', 'Lägg till spelare');
      if (add.disabled) break;
      fire(add, 'click');
    }
    expect(all('input[type=text]')).toHaveLength(52);
    expect(byText<HTMLButtonElement>('button', 'Lägg till spelare').disabled).toBe(true);
  });

  it('lets a big table past the old seven-player cap', () => {
    mount();
    for (let index = 0; index < 8; index++) fire(byText('button', 'Lägg till spelare'), 'click');
    const inputs = all('input[type=text]') as HTMLInputElement[];
    expect(inputs).toHaveLength(10);
    inputs.forEach((input, index) => typeInto(input, `Spelare ${index + 1}`));

    expect(host.textContent).toContain('10 spelare × 5 kort = 50 av 52 kort · max 5');
    fire(one('form')!, 'submit');
    expect(host.textContent).toContain('Runda 1 av 9');
    expect(all('.prow')).toHaveLength(10);
  });
});

describe('card count', () => {
  const cardField = () => one('input[aria-label="Antal kort i första rundan"]') as HTMLInputElement;

  function namesFilled() {
    mount();
    const inputs = all('input[type=text]') as HTMLInputElement[];
    typeInto(inputs[0]!, 'Anna');
    typeInto(inputs[1]!, 'Björn');
  }

  it('offers ten by default and shows the deck arithmetic', () => {
    namesFilled();
    expect(cardField().value).toBe('10');
    expect(host.textContent).toContain('2 spelare × 10 kort = 20 av 52 kort');
  });

  it('preselects the down-and-back-up ladder', () => {
    namesFilled();
    expect(byText<HTMLButtonElement>('button', '10→1→10').getAttribute('aria-pressed')).toBe('true');
    expect(byText<HTMLButtonElement>('button', '10→1').getAttribute('aria-pressed')).toBe('false');
    expect(host.textContent).toContain('19 rundor · 10→1→10 kort');
  });

  it('switches back to the plain descent on request', () => {
    namesFilled();
    fire(byText('button', '10→1'), 'click');
    expect(host.textContent).toContain('10 rundor · 10→1 kort');
    fire(one('form')!, 'submit');
    expect(host.textContent).toContain('Runda 1 av 10');
  });

  it('always states the deck limit for the current table size', () => {
    namesFilled();
    expect(host.textContent).toContain('max 26');

    fire(byText('button', 'Lägg till spelare'), 'click');
    typeInto((all('input[type=text]') as HTMLInputElement[])[2]!, 'Cissi');
    expect(host.textContent).toContain('max 17'); // 52 / 3, rounded down
    expect(cardField().max).toBe('17');

    fire(byText('button', 'Lägg till spelare'), 'click');
    typeInto((all('input[type=text]') as HTMLInputElement[])[3]!, 'David');
    expect(host.textContent).toContain('max 13'); // 52 / 4
  });

  it('accepts a start well above ten when only two are playing', () => {
    namesFilled();
    typeInto(cardField(), '26');
    expect(host.textContent).toContain('52 av 52 kort');
    expect(byText<HTMLButtonElement>('button', 'Starta spelet').disabled).toBe(false);

    fire(one('form')!, 'submit');
    expect(host.textContent).toContain('Runda 1 av 51');
    expect(one('.round-head__cards')!.textContent).toContain('26');
  });

  it('explains the arithmetic when the deck cannot cover the request', () => {
    namesFilled();
    typeInto(cardField(), '27');
    expect(host.textContent).toContain('Går inte: 2 × 27 = 54 kort, leken har 52');
    expect(host.textContent).toContain('Max 26 kort med 2 spelare');
    expect(byText<HTMLButtonElement>('button', 'Starta spelet').disabled).toBe(true);
  });

  it('recovers once the request fits again', () => {
    namesFilled();
    typeInto(cardField(), '99');
    expect(byText<HTMLButtonElement>('button', 'Starta spelet').disabled).toBe(true);
    typeInto(cardField(), '12');
    expect(byText<HTMLButtonElement>('button', 'Starta spelet').disabled).toBe(false);
  });

  it('turns a start that fitted a small table into a warning when seats are added', () => {
    namesFilled();
    typeInto(cardField(), '20'); // fine for two
    expect(byText<HTMLButtonElement>('button', 'Starta spelet').disabled).toBe(false);

    fire(byText('button', 'Lägg till spelare'), 'click');
    typeInto((all('input[type=text]') as HTMLInputElement[])[2]!, 'Cissi');
    expect(host.textContent).toContain('Går inte: 3 × 20 = 60 kort');
    expect(byText<HTMLButtonElement>('button', 'Starta spelet').disabled).toBe(true);
  });

  it('rejects an empty or zero card count', () => {
    namesFilled();
    typeInto(cardField(), '0');
    expect(host.textContent).toContain('Ange minst 1 kort');
    expect(byText<HTMLButtonElement>('button', 'Starta spelet').disabled).toBe(true);
  });
});

describe('the 52-player extreme', () => {
  it('plays a single one-card round and finishes', () => {
    mount();
    for (let index = 0; index < 50; index++) fire(byText('button', 'Lägg till spelare'), 'click');
    const inputs = all('input[type=text]') as HTMLInputElement[];
    expect(inputs).toHaveLength(52);
    inputs.forEach((input, index) => typeInto(input, `S${index + 1}`));

    expect(host.textContent).toContain('1 runda · 1 kort');
    fire(one('form')!, 'submit');
    expect(host.textContent).toContain('Runda 1 av 1');
    expect(one('.round-head__cards')!.textContent).toBe('1kort');

    // One card, one trick: the winner bids 1 and everyone else bids 0.
    bump(0, 1);
    all('.prow')
      .slice(1)
      .forEach((_, index) => {
        const minus = all('.prow')[index + 1]!.querySelectorAll('.stepper button')[0]!;
        fire(minus, 'click'); // − commits 0 from blank
      });

    fire(byText('button', 'Spela rundan'), 'click');
    // ✓ everyone but the last seat; that one is forced by the round total.
    for (let seat = 0; seat < 51; seat++) {
      fire(all('.prow')[seat]!.querySelector('.verdict button')!, 'click');
    }
    expect(host.textContent).toContain('Stick: 1 av 1');

    fire(byText('button', 'Klar med rundan'), 'click');
    expect(host.textContent).toContain('Slutresultat');
  });
});

describe('dealer and förhand', () => {
  it('marks the dealer and the seat to their left', () => {
    startGame(['Anna', 'Björn', 'Cissi']);
    const rows = all('.prow');
    expect(rows[0]!.textContent).toContain('Given');
    expect(rows[1]!.textContent).toContain('Förhand');
    expect(rows[2]!.textContent).not.toContain('Förhand');
    expect(host.textContent).toContain('Björn börjar bjuda');
  });

  it('moves both round the table as the deal rotates', () => {
    startGame(['Anna', 'Björn', 'Cissi']);
    for (let seat = 0; seat < 3; seat++) bump(seat, 1);
    fire(byText('button', 'Spela rundan'), 'click');
    fire(all('.prow')[0]!.querySelector('.verdict button')!, 'click');
    fire(all('.prow')[1]!.querySelector('.verdict button')!, 'click');
    fire(byText('button', 'Klar med rundan'), 'click');

    const rows = all('.prow');
    expect(rows[1]!.textContent).toContain('Given');
    expect(rows[2]!.textContent).toContain('Förhand');
    expect(host.textContent).toContain('Cissi börjar bjuda');
  });
});

describe('the card counter', () => {
  it('says what the number means in both phases', () => {
    startGame(['Anna', 'Björn']);
    expect(one('.round-head__cards')!.textContent).toBe('10kort');

    bump(0, 1);
    bump(1, 1);
    fire(byText('button', 'Spela rundan'), 'click');
    expect(one('.round-head__cards')!.textContent).toBe('10kort');
  });
});

describe('the 10 × stick house rule', () => {
  it('carries the setting into the score sheet', () => {
    mount();
    const inputs = all('input[type=text]') as HTMLInputElement[];
    typeInto(inputs[0]!, 'Anna');
    typeInto(inputs[1]!, 'Björn');
    fire(byText('button', '10 × stick'), 'click');
    fire(one('form')!, 'submit');

    bump(0, 3); // Anna bids 3
    bump(1, 2); // Björn bids 2
    fire(byText('button', 'Spela rundan'), 'click');
    fire(all('.prow')[0]!.querySelector('.verdict button')!, 'click');
    fire(byText('button', 'Klar med rundan'), 'click');

    fire(byText('button', 'Protokoll'), 'click');
    const totals = all('.sheet tfoot td').map((cell) => cell.textContent?.trim());
    expect(totals[1]).toContain('30'); // 10 × 3, not 10 + 3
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
    expect(host.textContent).toContain('Runda 2 av 19');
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

    expect(host.textContent).toContain('Runda 1 av 19');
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
