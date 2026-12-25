# bestbefore

A kitchen of fridges for the things you save. Paste a link or a caption, or add a screenshot or a saved video, and it gets sorted into a fridge (School, AI, Tech or your own) and onto a shelf such as Hackathons, Math skills or Repos. Things go mouldy as their deadline gets close, a sticky note goes up on the fridge door in the last week, and the app tells you which one to "eat" first.

**The problem:** students save useful videos and posts about hackathons, competitions and skills, then forget them until the deadline has passed.

## How it works

1. The server reads the page behind the link. If a site doesn't allow that, you paste the caption, or add a screenshot or the video. For a TikTok link, that is its caption, the words on the screen and the subtitles. For a video you add yourself, your browser takes 8 still pictures from it and sends only those.
2. Claude Haiku 5.5 sees your fridges, your shelves and up to three titles from each shelf. It picks a fridge and a shelf, writes a one-sentence summary and a 10-minute first step, and quotes the words that give the sign-up and end dates. The app counts down to sign-up first, and you can switch to the end date and back.
3. **Lists become bullet points.** If a video or post lists competitions, repos, books, tips or anything else, you get every one, with its link and deadline if they're given. For the ones that are missing, press **Find deadlines** or **Find links** and Claude searches the web for up to ten at a time. If the video describes things without naming them, you get the best match, marked “probably”. Searching only happens when you press the button, because each search costs about a cent, and the whole site stops at 50 searches a day.
4. **Code checks the AI.** The quote must really be in the text, and it must contain the same day and month, and the year if one is given. If not, or if it could be read two ways (5/1), the app asks you to check the date. A link must be written in the text, or be a page the web search returned (or one that opens and is on the same site or says the name).
5. **You decide.** Nothing is saved until you say yes, and you can pick another fridge or shelf first.
6. Code, not AI, works out how fresh each thing is and what to do first.

**Not ready yet?** Freeze it. It waits behind the freezer door and comes back on the day you pick, with a note on the fridge. Nothing stays frozen past the day before its deadline, and you can add the day to your calendar for a reminder on your phone.

You can rename any fridge (press its name) or shelf (press its label), and the AI sorts by your names from then on. You can have up to six fridges, and pick from eight kitchens and eight styles of fridge.

Your fridges are stored only in your own browser. Whatever you paste is sent to the server and to Anthropic's API to be sorted, along with your fridge and shelf names and those few titles. Finding deadlines or links sends the names in that list and the title of the thing you saved. The server doesn't store any of it.

## Run it

You need [Node.js](https://nodejs.org) 24 (24.2 or newer) and an [Anthropic API key](https://platform.claude.com/keys/api-keys).

1. `npm install`
2. Copy `.env.example` to `.env` and put your key in it. Never share that file.
3. `npm start`, then open http://localhost:3000

**Online:** `render.yaml` sets it up on [Render](https://render.com). Choose New > Blueprint, pick this repo, and paste your key when Render asks. Set a monthly spend limit in the Claude Console first, because anyone with the link can use your key's budget.

`npm test` runs the tests. They use a stand-in for the AI, so they are free.

## Files

| File | Job |
|---|---|
| `index.html` | The page: what's saved, the shelves, the doors and the zoom |
| `kitchen.js`, `kitchen.css` | Draw the kitchens and the closed fridges |
| `marble.webp` | The marble texture |
| `server.js` | Keeps the key secret, talks to the AI, limits daily use |
| `read-link.js` | Turns a link into text, and blocks links to private networks |
| `render.yaml` | Settings for running it on Render |
| `rules.js` | Date checks, freshness, the freezer, what to eat first, and what goes where on the shelves |

## Limits

- Instagram and Facebook posts, and sites that block apps (Devpost is one), need a screenshot, a saved video or pasted text.
- For a video link it reads the caption or description, and for TikTok also the words on the screen and the subtitles. For a saved video it looks at 8 moments, so it can miss words that flash by. It never hears what is said.
- Deadlines count whole days. The exact time and time zone are only shown as quoted.
- The app can only show its notes while it's open. For a reminder at any other time, use the calendar button.
- On a free host, the site naps after 15 quiet minutes. The next visit takes about a minute to load, and the daily limits start again from zero, so the spend limit in the Claude Console is the real cap.
- Clearing your browser data empties the fridges.

## Credits

Marble texture: [Marble012 by ambientCG](https://ambientcg.com/view?id=Marble012), CC0.
