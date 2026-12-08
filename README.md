# OAuth app setup guides

A small web tool that tells a developer what it takes to set up an OAuth app and get it approved: difficulty, time (including approval wait), requirements, and what an AI agent can do versus what the developer must do themselves.

Live: https://oauth-app-setup-guides-gamma.vercel.app

## What is in it

- A library of 5 hand-written guides: Slack, Google, Notion, LinkedIn, HubSpot. Each is written only from official docs and carries a label saying what I did and did not test.
- A live generator for any app name or website. It works in two steps: the model proposes official-docs URLs, then the server fetches them and keeps only pages that load and mention OAuth. A second model call summarises only those fetched pages. Anything the pages do not say is shown as "not stated in sources", and the sources used are listed.

## Run it

```
npm i -g vercel
vercel dev
```

Set `GEMINI_API_KEY` (a free-tier Google AI Studio key) and optionally `GEMINI_MODEL` as environment variables. No keys are in the repo.

## Key decisions

- Plain static page plus two serverless functions. No database, no accounts, nothing to leak.
- Free-tier model only. The task is summarising short docs, which a small model does well.
- Fetch-then-summarise instead of asking the model from memory. This stops invented links and invented approval times.
- The API key lives only in the host's encrypted environment settings.

## What I verified

- Notion: created a public OAuth connection in my own workspace. Confirmed the form fields and that credentials are issued instantly. Marketplace review timing is from docs only.
- Generator: ran it on Zoom and Asana. Both returned guides with sources and "not stated in sources" where docs were silent.
- Slack, Google, LinkedIn, HubSpot: read from official docs, not tested by creating an app. I did not create apps in work or community workspaces. LinkedIn and HubSpot do not state review timelines, so none are given.

## Limitations

- Free-tier quota: if it runs out, the generator shows a "generator busy, try again shortly" message and the library still works.
- The generator reads only 4 to 5 pages, so depth varies. The Asana result leaned on a page about app components.
- Timings come from docs and can change.
- Not tested: any Marketplace or app review submission.
