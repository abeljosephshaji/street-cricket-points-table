# Gully Premier League — Street Cricket Points Table

A zero-framework, static web app built with **plain HTML, CSS, and JavaScript** that calculates a street cricket tournament points table directly from a JSON file (`matches.json`).

## Features

- **Data-driven (`matches.json`)**: Edit teams or match scores in `matches.json` and reload the page — no code changes required.
- **Standings & tiebreakers**: Computes Played (`P`), Won (`W`), Lost (`L`), Tied (`T`), Run Difference (`RD` = runs scored minus runs conceded), and Points (`Pts`: win = 2, tie = 1, loss = 0). Sorts by **Points**, then **Run Difference**, then **Team Name**.
- **Empty score handling**: Any match missing a score (`null`, `""`, or blank) is marked **no data** and excluded from the standings — never treated as `0`.
- **Inactive team handling**: A 5th team (`Terrace Titans`) with zero matches is displayed with **no data** for its numbers.
- **2-step visitor popup (browser-only)**: On first visit, prompts for the visitor's nickname (Step 1) and favourite team (Step 2), stores the choice in `localStorage` only, and highlights that team in the points table and match cards.
- **Mobile-friendly**: Responsive layout tested at phone width (`375px`) with touch-friendly controls and no horizontal page overflow.

## Project Structure

- `index.html` — Page markup and 2-step visitor modal
- `styles.css` — Responsive styling and favourite-team highlighting
- `app.js` — JSON loading, score validation, points calculation, sorting, and browser-only personalization
- `matches.json` — Tournament teams and match results (10 completed matches + 1 incomplete match, plus 1 team with no matches)

## How to Run Locally

Because the browser `fetch()` API blocks reading local `matches.json` over `file://` URLs, serve the folder over a local HTTP server:

```bash
# Python 3
python -m http.server 8000
```

Then open <http://localhost:8000> in your browser (or use VS Code's **Live Server** extension / `npx serve`).

### Deploying to GitHub Pages

1. Push this folder to a public GitHub repository.
2. In the repository, go to **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch** (`main`, `/ (root)`).
4. Save and open the generated `https://<username>.github.io/<repo>/` URL.

## AI Tools Used

- **Antigravity** (powered by **Gemini**) for building the static HTML/CSS/JS application, generating the sample `matches.json` dataset, and running browser verification.

## One Thing Checked / Fixed

- **Preventing empty scores from becoming `0` in JavaScript**: In JS, `Number("")` and `Number("   ")` silently evaluate to `0`. We verified and implemented a strict `parseScore()` check in `app.js` that rejects `null`, `undefined`, `""`, and whitespace-only strings before numeric parsing, ensuring incomplete matches are always marked `no data` and excluded while genuine `0`-run scores still count.
- **Browser & mobile verification**: Tested end-to-end in a local browser across desktop and `375x667` mobile viewports, confirming empty-nickname validation, Step 1 → Step 2 navigation, points/RD tiebreaker ordering, `no data` rendering, and zero horizontal overflow.
