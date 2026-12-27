# Uwatch

A personal library for films, TV shows, anime and manga. Track. Rate. Relive.

![The dashboard, open on an anime in progress with one cell per episode](docs/screenshots/dashboard.jpg)

| | |
|---|---|
| ![A show page with its episode grid and rating](docs/screenshots/title.jpg) | ![The library as a wall of posters with filters](docs/screenshots/library.jpg) |
| **Every title has its own page.** Press an episode to mark your place, then rate and review it. | **Your whole library.** Filter by type, status, genre or rating. |

<p align="center">
  <img src="docs/screenshots/mobile-dashboard.jpg" width="240" alt="The dashboard on a phone">
  <img src="docs/screenshots/mobile-library.jpg" width="240" alt="The library on a phone">
  <img src="docs/screenshots/mobile-statistics.jpg" width="240" alt="Statistics on a phone">
</p>

![Statistics: what was watched and read, month by month](docs/screenshots/statistics.jpg)

Screenshots show the built-in sample data. Artwork belongs to its owners.

## Run it

Needs Node 20.9 or newer. There is no database to install.

```
npm install
npm run dev
```

Open http://127.0.0.1:3000. Add a title, or press "Look around with sample data".

Your library is saved in `.uwatch` in your home folder. Copy that folder, with the app stopped, to back it up.

### Movie search

TV shows, anime and manga can be searched without a key (TVMaze and AniList). Movies need a free TMDB token: copy `.env.example` to `.env.local`, fill in `TMDB_API_TOKEN` and restart.

### Bring your lists

Open Import and choose the file MyAnimeList or IMDb gave you. IMDb files need the TMDB token above. Neither site exports written reviews, and IMDb doesn't say when you watched something: the day you rated a movie is used instead, unless you turn that off.

## What works

- Dashboard, library, one page per type, in progress, watchlist, history, statistics and discover
- Search and add, or add a title by hand and edit it later
- Status, half-point ratings, reviews, episode and chapter progress, rewatches, removal
- Private notes, start and finish dates, and watchlist priority
- Filters by title, type, format, status, genre and rating; sorting; grid and list. Filters live in the address, so they can be bookmarked
- Import from MyAnimeList (anime and manga lists) and IMDb (ratings and watchlist), with a preview before anything is saved. Import again later to pick up changes
- Sample data that is labelled and can be removed in one press

## Not built yet

- Custom lists, settings, export
- Sign-in with Supabase. Until then, the app won't start against a hosted database unless you opt in (see `.env.example`)

## How it fits together

| Folder | Holds |
|---|---|
| `src/config` | Product name, navigation, environment settings |
| `src/domain` | Tracking rules: progress, seasons, status changes. No database or UI, fully unit tested |
| `src/db` | Schema, migrations, and the client (embedded PGlite, or Postgres with `DATABASE_URL`) |
| `src/services` | Library, history, statistics, importing, sample data, and one module per metadata provider |
| `src/features` | Screens and their interactions |
| `src/components` | Shared UI |

To rename the app, edit `src/config/app.ts`.

The browser previews each change with the same rules in `src/domain` that the server applies, so the screen updates at once and can't drift from what is saved.

## Commands

| Command | Does |
|---|---|
| `npm run dev` | Development server |
| `npm run build`, `npm start` | Production build, and run it |
| `npm test` | Unit tests, plus integration tests on an in-memory Postgres |
| `npm run lint`, `npm run typecheck` | Static checks |
| `npm run db:generate` | Create a migration after changing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations to `DATABASE_URL`. The embedded database migrates itself |

Metadata and artwork come from [AniList](https://anilist.co), [TVMaze](https://www.tvmaze.com) (CC BY-SA) and [TMDB](https://www.themoviedb.org). This product uses the TMDB API but is not endorsed or certified by TMDB. Inspired by [Yamtrack](https://github.com/FuzzyGrim/Yamtrack); no code is shared.
