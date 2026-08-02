import { useMemo, useState } from 'preact/hooks';
import {
  buildLadder,
  canDeal,
  cardsNeeded,
  DECK_SIZE,
  defaultStartFor,
  MAX_PLAYERS,
  MIN_PLAYERS,
  maxStartFor,
} from '../game/ladder';
import { createGame } from '../game/reducer';
import { DEFAULT_LADDER_MODE, DEFAULT_VARIANT } from '../game/types';
import type { ExactScoring, Game, LadderMode, MissScoring } from '../game/types';

type Props = { onCreate: (game: Game) => void };

export function Setup({ onCreate }: Props) {
  const [names, setNames] = useState<string[]>(['', '']);
  const [exactScoring, setExactScoring] = useState<ExactScoring>(DEFAULT_VARIANT.exactScoring);
  const [zeroBidPoints, setZeroBidPoints] = useState(DEFAULT_VARIANT.zeroBidPoints);
  const [missScoring, setMissScoring] = useState<MissScoring>(DEFAULT_VARIANT.missScoring);
  const [minusPerTrick, setMinusPerTrick] = useState(DEFAULT_VARIANT.minusPerTrick);
  const [ladderMode, setLadderMode] = useState<LadderMode>(DEFAULT_LADDER_MODE);
  const [customStart, setCustomStart] = useState<number | null>(null);
  const [dealerRuleWarning, setDealerRuleWarning] = useState(DEFAULT_VARIANT.dealerRuleWarning);

  const playerCount = names.length;
  const maxStart = maxStartFor(playerCount);
  // What the scorekeeper asked for, not what we wish they had asked for.
  const requested = customStart ?? defaultStartFor(playerCount);
  const dealable = canDeal(playerCount, requested);
  const start = dealable ? requested : maxStart;

  const ladder = useMemo(
    () => buildLadder(playerCount, ladderMode, start),
    [playerCount, ladderMode, start],
  );

  // "10→1→10" reads better than nineteen numbers joined by dots.
  const ladderShape =
    start === 1 ? '1' : ladderMode === 'downUp' ? `${start}→1→${start}` : `${start}→1`;

  const filled = names.filter((name) => name.trim().length > 0).length;
  const canStart = playerCount >= MIN_PLAYERS && filled >= MIN_PLAYERS && dealable;

  const setName = (index: number, value: string) =>
    setNames((current) => current.map((name, i) => (i === index ? value : name)));

  const addPlayer = () => setNames((current) => (current.length < MAX_PLAYERS ? [...current, ''] : current));

  const removePlayer = (index: number) =>
    setNames((current) => (current.length > MIN_PLAYERS ? current.filter((_, i) => i !== index) : current));

  const move = (index: number, delta: number) =>
    setNames((current) => {
      const target = index + delta;
      if (target < 0 || target >= current.length) return current;
      const next = current.slice();
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved!);
      return next;
    });

  const submit = (event: Event) => {
    event.preventDefault();
    if (!canStart) return;
    onCreate(
      createGame({
        names,
        variant: { exactScoring, zeroBidPoints, missScoring, minusPerTrick, dealerRuleWarning },
        ladderMode,
        ladderStart: start,
      }),
    );
  };

  return (
    <form class="page" onSubmit={submit}>
      <header class="site-header">
        <a class="brand" href="/">Plump</a>
      </header>

      <h1>Nytt spel</h1>
      <p class="hint">Ordningen är sittordningen — givaren går ett steg medsols varje runda.</p>

      <div class="stack setup__section">
        {names.map((name, index) => (
          <div class="setup__player" key={index}>
            <span class="setup__seat num">{index + 1}.</span>
            <input
              type="text"
              value={name}
              placeholder={`Spelare ${index + 1}`}
              autocomplete="off"
              enterkeyhint={index === names.length - 1 ? 'done' : 'next'}
              maxLength={18}
              onInput={(event) => setName(index, (event.target as HTMLInputElement).value)}
            />
            <button
              type="button"
              class="icon-btn"
              onClick={() => move(index, -1)}
              disabled={index === 0}
              aria-label={`Flytta ${name || `spelare ${index + 1}`} uppåt`}
            >
              ↑
            </button>
            <button
              type="button"
              class="icon-btn"
              onClick={() => removePlayer(index)}
              disabled={names.length <= MIN_PLAYERS}
              aria-label={`Ta bort ${name || `spelare ${index + 1}`}`}
            >
              ✕
            </button>
          </div>
        ))}

        <button type="button" class="btn" onClick={addPlayer} disabled={playerCount >= MAX_PLAYERS}>
          + Lägg till spelare
        </button>
      </div>

      <details class="rules">
        <summary>Husregler</summary>
        <div class="rules__body">
          <div class="rules__group">
            <label>Rätt bud</label>
            <div class="choice">
              <button type="button" aria-pressed={exactScoring === 'plus'} onClick={() => setExactScoring('plus')}>
                10 + stick
              </button>
              <button type="button" aria-pressed={exactScoring === 'times'} onClick={() => setExactScoring('times')}>
                10 × stick
              </button>
            </div>
            <p class="hint small">
              {exactScoring === 'plus'
                ? 'Bud 3 som klaras ger 13 p.'
                : 'Bud 3 som klaras ger 30 p. Bud 1 ger 10 p.'}
            </p>
          </div>

          <div class="rules__group">
            <label>Klarat nollbud</label>
            <div class="choice">
              {[10, 5].map((points) => (
                <button
                  key={points}
                  type="button"
                  aria-pressed={zeroBidPoints === points}
                  onClick={() => setZeroBidPoints(points)}
                >
                  {points} p
                </button>
              ))}
              <input
                class="number-input"
                type="number"
                inputMode="numeric"
                min={0}
                max={50}
                value={zeroBidPoints}
                aria-label="Eget antal poäng för klarat nollbud"
                onInput={(event) =>
                  setZeroBidPoints(Math.max(0, Number((event.target as HTMLInputElement).value) || 0))
                }
              />
            </div>
            <p class="hint small">Nollbudet har sin egen poäng — övriga bud följer regeln ovan.</p>
          </div>

          <div class="rules__group">
            <label>Missat bud</label>
            <div class="choice">
              <button type="button" aria-pressed={missScoring === 'plump'} onClick={() => setMissScoring('plump')}>
                0 p + plump
              </button>
              <button type="button" aria-pressed={missScoring === 'minus'} onClick={() => setMissScoring('minus')}>
                Minuspoäng
              </button>
            </div>
            {missScoring === 'minus' && (
              <div class="row">
                <input
                  class="number-input"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={20}
                  value={minusPerTrick}
                  aria-label="Minuspoäng per stick fel"
                  onInput={(event) =>
                    setMinusPerTrick(Math.max(1, Number((event.target as HTMLInputElement).value) || 1))
                  }
                />
                <span class="hint">minus per stick fel</span>
              </div>
            )}
          </div>

          <div class="rules__group">
            <label>Kortstege</label>
            <div class="choice">
              <button type="button" aria-pressed={ladderMode === 'down'} onClick={() => setLadderMode('down')}>
                {start}→1
              </button>
              <button type="button" aria-pressed={ladderMode === 'downUp'} onClick={() => setLadderMode('downUp')}>
                {start}→1→{start}
              </button>
            </div>
            <div class="row">
              <input
                class={dealable ? 'number-input' : 'number-input number-input--bad'}
                type="number"
                inputMode="numeric"
                min={1}
                max={maxStart}
                value={requested}
                aria-label="Antal kort i första rundan"
                aria-invalid={!dealable}
                onInput={(event) => {
                  const raw = (event.target as HTMLInputElement).value;
                  setCustomStart(raw === '' ? null : Math.floor(Number(raw)));
                }}
              />
              <span class="hint">kort i första rundan</span>
            </div>
            <p class={dealable ? 'hint small' : 'hint small hint--warn'}>
              {dealable
                ? `${playerCount} spelare × ${requested} kort = ${cardsNeeded(playerCount, requested)} av ${DECK_SIZE} kort · max ${maxStart}`
                : requested < 1 || !Number.isInteger(requested)
                  ? `Ange minst 1 kort. Max ${maxStart} med ${playerCount} spelare.`
                  : `Går inte: ${playerCount} × ${requested} = ${cardsNeeded(playerCount, requested)} kort, leken har ${DECK_SIZE}. Max ${maxStart} kort med ${playerCount} spelare.`}
            </p>
          </div>

          <div class="rules__group">
            <label class="toggle">
              <input
                type="checkbox"
                checked={dealerRuleWarning}
                onChange={(event) => setDealerRuleWarning((event.target as HTMLInputElement).checked)}
              />
              <span>
                Varna när buden går jämnt ut
                <span class="hint small" style="display:block">
                  Givaren får inte lägga så att summan blir exakt antalet stick. Varning, aldrig stopp.
                </span>
              </span>
            </label>
          </div>
        </div>
      </details>

      <p class="hint setup__section">
        {ladder.length} {ladder.length === 1 ? 'runda' : 'rundor'} · {ladderShape} kort
      </p>

      <button type="submit" class="btn btn--primary btn--block btn--lg" disabled={!canStart}>
        Starta spelet
      </button>
      {!canStart && (
        <p class="hint small" style="text-align:center">
          {filled < MIN_PLAYERS ? 'Fyll i minst två namn.' : 'Justera antalet kort — leken räcker inte.'}
        </p>
      )}
    </form>
  );
}
