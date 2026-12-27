# MB2C Capital

One tool that compares rentals, commercial property, private funds, owning vs. renting a home, stocks, bonds, municipal bonds, cash, businesses, art, gold and other assets on the same after-tax basis.

`MB2C-Capital.html` is the whole app. Open it in a browser. Nothing to install, and it contains none of your numbers.

## Keep the app and your data apart

| What | Where | Who can see it |
|---|---|---|
| The app (this folder) | A GitHub repository with Pages turned on | Anyone with the link. It holds no personal data |
| Your numbers (`portfolio.json`) | A second, **private** GitHub repository, or a shared iCloud Drive folder | Only people you invite |

Never put `portfolio.json` in the app repository. The app refuses to save unencrypted data to a public repository.

## Put the app online

1. On github.com, create a repository such as `mb2c-capital` and upload everything in this folder.
2. Make a copy of `MB2C-Capital.html` named `index.html` and upload that too.
3. Under Settings, then Pages, choose the main branch. GitHub shows the web address, which also works on iPhones.

Then open the app, go to Save and share, and link the private data repository.

## Change the app

Edit the files in `src`, then run `./build.sh` on a Mac. It runs the tests and rebuilds the single file.

- `src/engine.js`: all calculations
- `src/store.js`: file format, merging, v1.6 import, encryption, GitHub
- `src/app.js`, `src/styles.css`: pages and appearance
- `src/markets.js`: Dallas-area starting points from v1.6, dated and not rechecked
