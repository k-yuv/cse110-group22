# Social Media

The Social Media chapter is the second main activity in the story. The player reviews three posts about Big Drug Inc. catnip and, for each one, picks the thought that best explains whether the post is reliable. This doc explains what the screen does, where its code lives, and how it's tested.

## What it does

The chapter is the page at `/social-media`, opened from the **Social Media Posts** folder on the desk once Online Articles is done (see [Desk-View.md](Desk-View.md) and [Route-Guard.md](Route-Guard.md)). It is drawn with Konva and shows:

| Part of the screen | What it is |
| --- | --- |
| Laptop | The post: the app, author, preview and video transcript |
| Thought bubbles | Four answers to "is this post reliable?", loaded from the backend |
| Feedback bubble | Why the picked thought is right or wrong |
| **Next** / **Done** | Moves to the next post once the right thought is picked. **Done** on the last post. |
| Progress bar | Posts reviewed, out of 3 |
| Back button | Asks "Are You Sure?" before leaving (see [Back-Confirmation.md](Back-Confirmation.md)) |

### Answering a post

1. The post's four thoughts load from the backend and fade in. If they can't load, an error shows with a **Try again** button.
2. The player clicks a thought. The backend checks it and sends back whether it's correct, plus feedback. While it's checking, other clicks are ignored. If it can't be reached, an error shows and the player can click again.
3. **Wrong:** every thought shakes and glows red, and the feedback explains why.
4. **Right:** the thought turns green, the progress bar fills a slot, the post locks, and **Next** unlocks.
5. **Next** shows the next post and loads its thoughts.

### Finishing the chapter

On the last post, **Next** becomes **Done**. Pressing it adds every post's evidence to the [Journal](Journal.md) and calls `completeActivity('social')`, then goes to `/desk`, where Social Media Posts shows **Done!** and Interviews unlocks. If saving fails, the player stays and sees **Could not save social media progress**.

## Backend routes

The posts themselves (app, heading, author, transcript, evidence ids) stay in the frontend, in `socialMediaContent.tsx`. The backend only holds each post's thoughts, so which one is correct never reaches the browser before the player picks.

| Route | Called by | Returns |
| --- | --- | --- |
| `GET /api/social-media/:levelId/posts/:postId/thoughts` | `getThoughts(levelId, postId)` when a post is shown | The four thoughts, `[{ id, text }]`, without which is correct |
| `POST /api/social-media/:levelId/posts/:postId/answers` with `{ thoughtId }` | `submitThought(levelId, postId, thoughtId)` on each pick | `{ correct, feedback }` |

Both respond 404 for an unknown level or post, and the POST also for a thought that isn't one of the post's.

The thoughts live in `backend/seed/socialMediaThoughts.json`, which is copied to `backend/data/socialMediaThoughts.json` when the server starts if that file is missing. Each entry is one post:

```json
{
  "levelId": "catnip",
  "postId": "catnip-influencer",
  "thoughts": [
    { "id": "catnip-no-sponsored", "text": "No. They push one brand with no #sponsored tag.", "correct": true, "feedback": "Right! ..." }
  ]
}
```

Every post has exactly four thoughts, exactly one correct. The `levelId` and `postId` must match the level and post ids in `socialMediaContent.tsx`.

These routes replace the old sample MCQ routes (`/api/chapters/:chapter/questions/...`). See [MCQ-Component.md](MCQ-Component.md).

## Where the code is

```
backend/
├── seed/socialMediaThoughts.json         ← each post's four thoughts, the right one, and feedback
└── src/features/socialMedia/             ← router, controller, service, tests

frontend/src/
├── services/socialMedia.ts               ← getThoughts(), submitThought()
└── components/Social-Media/
    ├── socialMediaContent.tsx            ← text, colors, layout, and the posts
    ├── socialMediaModel.tsx              ← useSocialMediaModel: sizing, loading thoughts, checking picks, Next/Done
    ├── socialMediaSelection.ts           ← the SocialThoughtSelection type
    ├── socialMediaView.tsx               ← draws the screen, the errors and Try again
    ├── parts/                            ← the laptop, post and thought bubbles
    └── tests/
        └── fakeSocialMediaService.ts     ← fake backend the component tests use
```

### Which file do I open?

| I want to... | Open |
| --- | --- |
| Change a thought, which one is right, or its feedback | `backend/seed/socialMediaThoughts.json` (then delete `backend/data/socialMediaThoughts.json` so it's copied again) |
| Change a post's text or evidence | `socialMediaContent.tsx` |
| Add a post | Both: the post in `socialMediaContent.tsx` and its thoughts in the seed file, with the same ids |

## Tests

Run the tests from `frontend/` and `backend/` with `npm test`.

| Test file | What it checks |
| --- | --- |
| `backend/.../socialMedia.test.ts` | Getting thoughts without the answer or feedback, checking right and wrong picks, picking the post by level, 404s, bad bodies, bad or unreadable data. The seed file has every frontend post, each with four thoughts and exactly one correct. |
| `services/tests/socialMedia.test.ts` | The URLs and body the service sends, and that it throws on an error response |
| `Social-Media/tests/socialMediaContent.test.ts` | The posts, and that their ids match the ones the backend has thoughts for |
| `Social-Media/tests/socialMediaModel.test.tsx` | Loading thoughts for each post, a load error and Try again, the backend checking each pick, a check error, ignoring picks while checking, feedback, shaking, unlocking Next, Done saving evidence and progress, save errors, resizing |
| `Social-Media/tests/socialMediaView.test.tsx` | Thoughts appearing once loaded, hover, red and green glows, feedback, Next and Done, taps, and both errors |

The backend isn't running in frontend tests, so they mock `services/socialMedia` with `tests/fakeSocialMediaService.ts`, which gives every post four made-up thoughts with the second one correct.
