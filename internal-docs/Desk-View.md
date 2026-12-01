# Desk View

The desk is the hub screen the player returns to between activities (issue #25). This doc explains what it does, where its code lives, and how it's tested.

## What it does

The desk is the page at `/desk`. It's drawn with Konva and shows six things the player can click:

| Item on the desk | What it is | Goes to |
| --- | --- | --- |
| Online Articles folder | Main activity 1 | `/online-article` |
| Social Media Posts folder | Main activity 2 | `/social-media` |
| Interviews folder | Main activity 3 | `/interview` |
| AI Images picture | Minigame | `/ai-image` |
| "TO DO: clean desk!" sticky note | Minigame | `/clean-desk` |
| Create Article card | The final step | `/create-article` |

Typing the URL of a locked screen sends the player back to the desk (see [Route-Guard.md](Route-Guard.md)).

### Locked and unlocked

The main activities unlock **in story order**: each one needs the one before it done.

| Item | Unlocks when |
| --- | --- |
| Online Articles | Always open |
| Social Media Posts | Online Articles is done |
| Interviews | Social Media Posts is done |
| Create Article | Interviews is done |
| Both minigames | Always open (they're side activities) |

A locked item has a **"Must gather more evidence"** sticky note on it. Clicking it does nothing, and hovering it shows a "not allowed" cursor.

### Done! notes

A finished activity gets a pink **"Done!"** sticky note. This matches the progress states in the [Central View Figma frames](https://www.figma.com/design/bgVtm8bS5bJKMasBZrqcJA/CSE110-Mockups?node-id=100-3).

### Hover effect

Hovering any unlocked item makes it grow slightly, with a soft light behind it. This comes from the `HoverSpotlight` component.

### Fits any window size

Every position and size on the desk is a **fraction of the window**, not a pixel value, so the desk fills the screen at any size. For example, `x: 0.23, y: 0.36` means "23% across, 36% down". On a very wide, short window, items size themselves by the height instead, so nothing gets cut off.

### Progress

Which activities are done is saved in the browser (`localStorage`), so it survives a page refresh. This is a **mock**: there's no backend route for progress yet. When there is, only `services/progress.ts` needs to change.

**Restarting the frontend starts a new game.** Each time `npm run dev` (or a build) starts, `vite.config.ts` gives that run a new session id (`__GAME_SESSION_ID__`). When the page loads, `startGameSession()` in `services/gameSession.ts` (called from `main.tsx`) compares it with the id saved under the `gameSession` key. If they differ, it wipes the saved game: progress, the journal, and whether the letter was read (`SAVED_GAME_KEYS`). Reloading the page or opening another tab during the same run keeps everything. A service that saves a new part of the game should add its key to `SAVED_GAME_KEYS`.

For a deployed build, the id is fixed when it's built, so the game resets after each new build, not when a server restarts.

### Not built yet

- The settings and help buttons from the mockup (issues #37 and #24).

## Where the code is

Everything is in `frontend/src/`:

```
frontend/src/
├── App.tsx                         ← the router: which URL shows which screen
├── routes.ts                       ← the URL of every screen
├── services/
│   ├── progress.ts                 ← saves and loads progress (mock, uses localStorage)
│   └── tests/progress.test.ts
└── components/
    ├── Not-Found/
    │   ├── notFoundView.tsx        ← the 404 page
    │   └── tests/notFound.test.tsx
    └── Desk/
        ├── deskView.tsx            ← draws the desk (display only)
        ├── deskModel.tsx           ← state, loading progress, what happens on click
        ├── deskRules.ts            ← the unlock rules (plain functions, no React)
        ├── deskContent.ts          ← labels, colors, and where each item sits
        ├── parts/
        │   ├── DeskItem.tsx        ← wrapper for anything clickable on the desk
        │   ├── HoverSpotlight.tsx  ← the hover grow-and-glow effect
        │   ├── Folder.tsx          ← a manila folder (the three main activities)
        │   ├── MinigameEntry.tsx   ← the AI Images picture and the clean desk note
        │   ├── CreateArticleButton.tsx
        │   └── StickyNote.tsx      ← the Done! and locked notes
        └── tests/
            ├── deskRules.test.ts
            ├── deskModel.test.tsx
            └── deskView.test.tsx
```

The files depend on each other in one direction, following the [File Structure Guide](File-Structure-Guide.md):

```
deskView.tsx  →  deskModel.tsx  →  deskRules.ts
                               →  services/progress.ts
                               →  routes.ts (to navigate)
```

### Which file do I open?

| I want to... | Open |
| --- | --- |
| Move an item, resize it, or change a color or label | `deskContent.ts` |
| Change the unlock order or rules | `deskRules.ts` (`STORY_ORDER`) |
| Change what happens when something is clicked | `deskModel.tsx` |
| Change how an item looks | the matching file in `parts/` |
| Change the hover effect | `parts/HoverSpotlight.tsx` |
| Add or rename a URL | `routes.ts`, then `App.tsx` |
| Connect progress to the real backend | `services/progress.ts` |

## Hooking up your screen

When you build one of the activity screens:

1. **Add a route** in `App.tsx`, using the path that's already in `routes.ts`, above the `"*"` route:

   ```tsx
   <Route path={ROUTES.onlineArticle} element={<OnlineArticles />} />
   ```

   If the screen unlocks with progress, wrap it in `<RouteGuard>` so typing its URL can't skip ahead. Social Media and Interviews already have guarded placeholder routes: replace the placeholder and keep the guard. See [Route-Guard.md](Route-Guard.md).

2. **Mark the activity done** when the player finishes it, by calling `completeActivity` from your screen's model, then send them back to the desk:

   ```ts
   import { completeActivity } from '../../services/progress';
   import { ROUTES } from '../../routes';

   await completeActivity('articles');
   navigate(ROUTES.desk);
   ```

   The desk shows the Done! note and unlocks the next activity on its own.

The activity names are `'articles'`, `'social'`, `'interviews'`, `'aiMinigame'`, and `'deskMinigame'`.

## How it's tested

Run the tests from `frontend/` with `npm test`.

### What the tests check

| Test file | What it checks |
| --- | --- |
| `Desk/tests/deskRules.test.ts` | The unlock rules: an empty desk, each step unlocking the next, all three done, and minigames not unlocking anything |
| `Desk/tests/deskModel.test.tsx` | The desk's behavior: Done! state for each Figma progress state, locked items not opening, each item going to the right URL, Create Article opening after Interviews, an error if progress fails to load, starting fresh if saved progress is unreadable, and resizing with the window |
| `Desk/tests/deskView.test.tsx` | The drawn desk: the loading message, the load error, each item wired to its own URL, locked and Done! notes on the right items, and the hover effect and cursor |
| `Not-Found/tests/notFound.test.tsx` | The 404 page's heading, and its link going back to the desk |
| `services/tests/progress.test.ts` | Completing an activity twice saves it once, bad saved progress is ignored, and resetting clears everything |

### How the tests see the desk

The desk is drawn on a canvas, and our tests can't see inside a canvas (see [Konva-Testing.md](Konva-Testing.md)). So the testing is split in two.

**The model tests** run `useDeskModel()` directly with `renderHook`, because every decision the desk makes lives there:

- what's done and what's locked
- where each click goes
- the error message

To "click" an item, a test calls the model's handler and checks which URL the router moved to:

```tsx
act(() => result.current.desk.onOpenActivity('articles'));
expect(result.current.path).toBe(ROUTES.onlineArticle);
```

**The view test** renders the real `<Desk />` with the fake Konva shapes from [Konva-Testing.md](Konva-Testing.md#when-everything-is-on-the-canvas), so it checks that each drawn item is wired to the right handler. On top of the usual fakes:

- A `Group` with a `name` becomes a `role="group"` labelled with that name. Every desk item is a `Group` named after its label, so `screen.getByRole('group', { name: ACTIVITY_LABELS.social })` finds the Social Media folder and `within(...)` finds the notes on it. No test IDs needed.
- `Group` passes hovers through with a fake Konva event. The fake `Stage` has no container of its own, so the cursor is set on the desk's `<main>`, and the test reads it from there.
- Shapes given a `ref` get a fake node whose `.to(...)` calls are recorded, so the test can check that hovering grows the item and lights it up.

Hover an item's label, not the item itself: like a real mouse, hovering only reaches the element and what it's inside of, and the hover effect sits inside the item.

The tests also follow two rules so they don't break for no reason:

- **They never type out text or URLs.** Labels and routes are imported from the code (`ROUTES`, `ACTIVITY_LABELS`, `LOADING_TEXT`, etc.), so rewording a label or renaming a URL doesn't break a test.
- **They only check the URL a click goes to, not the page shown there.** That way they keep passing as the real screens replace the 404 page.

### What the tests can't check

These depend on actually drawing the desk, so we can only check them by hand with `npm run dev`:

- [ ] Every item shows up in the right place, and nothing is cut off at different window sizes.
- [ ] Clicking where two items overlap opens the one on top.
- [ ] The hover effect looks right: the item grows from its center and the glow lines up with its edges.
- [ ] Play through each activity, and check the Done! and locked notes match the Figma frames at every progress state.
