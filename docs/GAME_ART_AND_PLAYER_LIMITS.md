# FABLE game artwork and player limits

The eight covers are original FABLE vector illustrations, bundled locally as SVG. Each game has a distinct subject, no game cover is fetched from a third-party service, and the covers work offline.

| Game | Cover subject |
| --- | --- |
| Mafia | A mystery table with shadowy players and glowing clue cards |
| Outside the Story | A traveler choosing a path through mountains |
| Who Am I? | A person facing a luminous mirror |
| Guess the Word | Wooden letter tiles and an open notebook |
| Charades | A performer on a spotlighted stage |
| Most Likely To | Friends laughing and pointing at a party table |
| Word Chain | A winding trail of connected word tiles |
| Draw & Guess | A sketchbook, drawing and pencil |

## Player counts

The source of truth for minimum and maximum player counts is `GAMES` in `src/domain/catalog.ts`. The chosen game's setup screen displays its own count; the home catalogue does not show a shared or unrelated player range. The same validator protects setup, game launch, and saved-session restoration.
