# Plump

Protokoll för kortspelet Plump (Oh Hell). En enhet, en protokollförare — appen
räknar bud, stick, poäng och plumpar.

Frontend-only: ingen backend, inga konton, inget nät efter första besöket.

## Kom igång

```bash
npm install
npm run dev      # http://localhost:4321
```

## Kommandon

| Kommando | Gör |
|---|---|
| `npm run dev` | Utvecklingsserver |
| `npm run build` | Statisk build till `dist/` |
| `npm run preview` | Serva `dist/` lokalt |
| `npm test` | Enhetstester (poängmotor, stege, reducer) |
| `npm run check` | Typkontroll av `.astro`/`.tsx` |
| `npm run size` | Kontrollerar prestandabudgeten mot `dist/` |
| `npm run icons` | Genererar om PWA-ikonerna från märket |
| `npm run verify` | test + build + size, som i CI |

## Arkitektur

Astro skickar noll JavaScript som standard. Hela spelet är **en Preact-ö**
(`src/components/Game.tsx`, `client:load`) eftersom protokollet, stegarna och
fasflödet delar ett och samma state-träd. Startsidans lista över sparade spel är
en egen liten ö (`client:idle`). Reglersidan skickar ingen JS alls.

```
src/
  game/         Ren logik, noll DOM — testad
    types.ts      Datamodell + standardvariant
    score.ts      Poängfunktionen, totaler, plumpar, ställning
    ladder.ts     Kortstege per antal spelare, givarrotation
    reducer.ts    Speltillstånd som en state machine
    storage.ts    localStorage, flera sparade spel
  components/   Preact-ön och dess delar
  lib/          Canvas: bildexport och konfetti
  pages/        Astro-sidor: /, /game, /regler
  styles/       Designtokens + komponent-CSS
```

### Poäng lagras aldrig

Varje poäng i appen härleds från en ren funktion:

```ts
score(bid, tricks, variant) =>
  bid === tricks
    ? bid === 0
      ? variant.zeroBidPoints
      : variant.exactScoring === 'times' ? 10 * tricks : 10 + tricks
    : variant.missScoring === 'plump' ? 0
    : -variant.minusPerTrick * Math.abs(bid - tricks)
```

Därför är det gratis att rätta en gammal runda — ändra rutan, allt nedströms
räknas om. Det är också appens ångra-funktion.

Nya husregler läggs till som fält på `Variant`, aldrig som grenar i UI:t. Sparade
spel från före en ny regel saknar fältet och faller tillbaka på det gamla
beteendet — `exactScoring` är testad just så.

### Kortstegen begränsas av leken, inte av vanan

`maxStartFor(n)` är rent `floor(52 / n)`: två spelare kan börja på 26 kort, sju
på 7. Tio kort är bara förslaget (`defaultStartFor`). Setup-skärmen räknar
`spelare × kort` mot 52 och säger vad som inte går, i stället för att tyst
klippa värdet.

### Appen stoppar aldrig inmatning

Husregler ger varningar, aldrig blockeringar. Går buden jämnt ut, eller summerar
sticken fel, syns det i gult — men knappen fungerar. Vad som hände vid bordet
vinner över vad appen tror.

## Prestandabudget

`npm run size` gzippar allt i `dist/` och fäller bygget om det växer förbi:

| Vad | Budget | Nu |
|---|---|---|
| JS | 50 kB gzip | ~19 kB |
| CSS | 5 kB gzip | ~3,5 kB |

Service worker-filerna räknas inte in — de precachas men parsas inte som del av
appens payload.

## Deploy

`npm run build` ger statiska filer i `dist/`. Fungerar som de är på Vercel,
Netlify eller GitHub Pages. Sätt lång cache på `_astro/*` (hashade filnamn).
