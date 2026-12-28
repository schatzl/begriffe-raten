# Begriffe umschreiben

A German word-guessing game for one phone. One person explains the term on the card without using it or the blocked words, the others guess. Each round lasts 60 seconds and ends with a gong.

- Two decks: children (2,012 terms, two blocked words each) and adults (2,038 terms, four blocked words each)
- Works offline and can be added to the home screen
- No tracking, no external resources; the cards already played are stored on the device only

## Structure

```
index.html              page
styles.css              styles
app.js                  game logic and gong
cards.js                both decks, one card per line: term|blocked words
service-worker.js       offline cache
manifest.webmanifest    name, colours and icons of the installed app
icons/                  icon.svg is the source, the PNG files are rendered from it
```

There is no build step. To run the game locally, serve the folder, for example with `python3 -m http.server`.

## Publishing changes

Every push to `main` publishes the game through `.github/workflows/deploy.yml` to https://schatzl.github.io/begriffe-raten/. After every change, raise the number of `CACHE` in `service-worker.js`, otherwise installed copies keep the old files.
