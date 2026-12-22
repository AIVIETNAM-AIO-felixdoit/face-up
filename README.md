<p align="center">
  <img src="docs/banner.jpg" alt="Painted illustration: four hands hold up four cards, each showing a different door. Title: Face Up. One ticket. Four readings." width="100%">
</p>

# Face Up

**Face Up shows a software team where they read the same Jira ticket differently, before anyone writes code.**

[![Install in Jira](https://img.shields.io/badge/install-in%20Jira-2447d8?logo=jira&logoColor=white)](https://aivietnam-aio-felixdoit.github.io/face-up/)
[![Demo video](https://img.shields.io/badge/demo-video-d93f24?logo=youtube&logoColor=white)](https://youtu.be/itOrc5GXYfE)
[![Atlassian Forge](https://img.shields.io/badge/Atlassian-Forge-14171f?logo=atlassian&logoColor=white)](https://developer.atlassian.com/platform/forge/)
[![Codegeist 2026](https://img.shields.io/badge/Codegeist-2026-f2b705)](https://codegeist2026.devpost.com)

- **[Install Face Up in Jira](https://aivietnam-aio-felixdoit.github.io/face-up/)**: needs a Jira admin and Rovo, no keys to set up
- **[Demo video](https://youtu.be/itOrc5GXYfE)** (2 min 45 s), recorded in a real Jira site
- **[Devpost submission](https://devpost.com/software/face-up)**: write-up and gallery
- Built from scratch during **[Codegeist 2026](https://codegeist2026.devpost.com)** (Devpost, October 27 to December 22, 2026)
- Category: Apps for Software Teams

## The problem

“Customers can cancel anytime.” A customer pays $120 for a year and cancels after six months. Product meant that they keep access and get no refund. QA expected a $60 credit. Engineering built it so that access ends today and the money is gone.

All three had read the ticket, and all three had called it clear. Nobody asked, because nobody knew there was a question. A refinement meeting often misses this too, since the first person to speak sets the answer for everyone else.

A coding agent reads the same sentence, picks one meaning and starts building. It does not mention that it had a choice.

Face Up asks everyone the question before the code exists, and keeps the answers hidden until all of them are in.

## What it does

You open Face Up inside a Jira ticket. A Rovo agent reads the ticket and finds two to four situations it leaves open. Each one is a single moment with real numbers and a quote of the sentence that sounded clear.

| Jira holds the ticket | The cards turn over | The rule goes into the ticket |
| --- | --- | --- |
| ![Jira message: We couldn't move your work item. Nobody has checked whether the team reads this ticket the same way.](docs/step-1-hold.png) | ![Four cards with four different answers from AI, Product, QA and Engineering](docs/step-2-reveal.png) | ![Ticket description with a green Agreed reading panel under the acceptance criteria](docs/step-3-rule.png) |

1. Somebody drags the ticket to In Progress. Jira refuses and says why.
2. Rovo finds the situations and shows them for confirmation before anything is saved.
3. Everyone who will build or check the ticket answers alone, and so does the AI. The cards stay face down.
4. All the cards turn over at once. A situation that everyone read the same way is settled on the spot.
5. Where the answers differ, the team picks one and writes a line about why.
6. The rule is written into the ticket, and the ticket can move.
7. The same AI reads the ticket again, to see whether the words are clear now.

Other details:

- Until the reveal, the browser is only told who has answered, never what they said.
- If somebody edits the ticket later, the agreement stops counting and the hold comes back.
- Outside coding agents can ask for the agreed rules over Atlassian MCP.
- If Face Up itself fails, the ticket goes through. A bug in this app should not freeze somebody's board.

In one real run on the sample ticket, Rovo gave the team's answer on 1 of 3 situations before the rules were written down, and on 3 of 3 after. That is one run on one ticket, not a benchmark.

## How it works

```mermaid
flowchart LR
  T[Jira ticket] --> R[Rovo agent<br/>Face Up Reader]
  R -->|save-situations| K[(Forge KVS)]
  R -->|submit-ai-reading| K
  P[People, one card each] -->|Custom UI| K
  K -->|reveal, over Realtime| B[Cards turn over]
  B -->|decide| D[Rule written into the ticket]
  D --> V[Workflow validator<br/>lets the ticket start]
  D --> M[Atlassian MCP<br/>get-agreed-behavior]
  M --> C[Coding agent]
```

| Forge module | What it does here |
| --- | --- |
| `jira:issueContext`, `jira:issuePanel`, `jira:globalPage` | The card table in the ticket, and a home page with every ticket checked so far |
| `jira:workflowValidator` | Holds the ticket until the team agrees. Face Up adds it to the workflow through the REST API, so nobody edits a workflow by hand |
| `rovo:agent` and five `action` modules | Finds the open situations, answers them, and tells anyone in Rovo chat what was agreed |
| `rovo:mcp` | Opens three of those actions to outside agents through the Atlassian MCP server |
| Forge KVS and Realtime | Keeps the answers, and turns the cards for everyone who has the ticket open |

The code is small enough to read in one sitting:

- [`src/lib/logic.ts`](src/lib/logic.ts): checks what the agent sends, groups the answers and decides when the hold opens. It has no Forge code in it, so it can be tested on its own
- [`src/index.ts`](src/index.ts): the resolver, the validator and the five agent actions
- [`src/lib/gate.ts`](src/lib/gate.ts): adds the hold to the Jira workflow
- [`prompts/agent.txt`](prompts/agent.txt): the agent's instructions
- [`static/app/src/Board.tsx`](static/app/src/Board.tsx): the card table

The agent has to quote the ticket word for word. The app looks for that quote in the ticket and sends the situation back if it is not there.

## Try it in five minutes

You need a Jira site with Rovo turned on, and a Jira admin account.

1. [Install the app](https://aivietnam-aio-felixdoit.github.io/face-up/) and open **Apps > Face Up** in Jira.
2. Choose **Set up the demo**. This creates a separate project called Face Up demo, with one ticket and the hold switched on. Your other projects are not touched.
3. Open the ticket and move it to In Progress. Jira refuses.
4. In the right-hand column of the ticket, under Apps, open **Face Up** and choose **Read it yourself**. Pick Engineering, answer, and put your card face down.
5. Turn the cards over and settle what differs. Move the ticket again. This time it goes.
6. Choose **Ask the AI again**. When Rovo shows its answers, choose **Confirm selected**.

To use your own words, create any ticket, open Face Up on it and choose **Find what it leaves open**. Rovo asks for confirmation twice, once for the situations and once for its own answers.

For MCP, an admin first turns on the app's tools in Atlassian Administration (Apps, then the site, then Connected apps, then Face Up). The server address is `https://mcp.atlassian.com/forge/7ba67f8a-7e4d-408e-9fdf-fc188ccaa32c`.

## What is real and what is a sample

| Part | In the demo ticket | In your own ticket |
| --- | --- | --- |
| Situations and the first AI answers | Recorded from a real Rovo run, labelled as recorded | Live Rovo run |
| Product and QA readers (Maya, Tom) | Invented, labelled “Sample reader” | Your teammates |
| Hold, ticket edits, second AI reading | Live | Live |

The sample is there so that one person can see a full table of cards without finding three colleagues.

## Run it from source

You need Node.js 22 or later and the [Forge CLI](https://developer.atlassian.com/platform/forge/getting-started/).

```bash
git clone https://github.com/AIVIETNAM-AIO-felixdoit/face-up.git
cd face-up
npm install
npm --prefix static/app install
npm run build:ui
forge register
forge deploy
forge install
```

There is no `.env` file and no API key. The AI runs on Rovo, so there is no separate LLM bill.

## Checks

```bash
npm test
```

All 8 tests pass. They cover invented quotes and malformed input from the agent, grouping the answers, settling what everyone read the same way, opening the hold only on a current agreement, writing the rules twice without duplicating them, and the sample ticket passing the same checks as a live one.

These were also checked by hand on a live Jira site:

- moving an unread ticket is refused, and an agreed ticket goes through
- editing an agreed ticket brings the hold back, with the message “This ticket changed after the team agreed on it”
- an outside MCP client can sign in, list the three tools and get the agreed rules for the demo ticket

## Bugs I fixed

**The window covered the button.** The first version opened Rovo from inside the Face Up window. My script could click anything, so it passed. A person could not finish, because Rovo asks for confirmation in a side panel and the window was on top of it. Now the window closes first and the ticket panel opens Rovo.

**Old cards stayed on the table.** After the first situation was settled, its cards were still on screen under the second one. Three neighbouring elements shared one React key, so React lost track of which to remove.

**The questions were too vague to disagree about.** The prompt now asks for one moment, real numbers, and options that say what happens to both the access and the money.

## Limitations

- **One person has tested it, on one demo site.** The live card turn uses Forge Realtime with a six-second refresh behind it, but it has not been tried with several people at once.
- **Projects that share a workflow share the hold.** The settings page says so before you turn it on.
- **Rovo can miss a gap.** Face Up helps a team find differences. It does not prove that none are left.
- **MCP has only been called from a small test script**, not from a coding agent in an editor.
- **Ticket text is read by Rovo.** The app calls no service outside Atlassian. [PRIVACY.md](PRIVACY.md) lists what it stores.

## What's next

1. Run it with a real team, with several people at the table at once.
2. Connect a coding agent over MCP and check that it builds what was agreed.
3. Remember which kinds of sentence keep splitting a team, and point them out in the next ticket.

## Built with

- [Atlassian Forge](https://developer.atlassian.com/platform/forge/), with Rovo, Realtime, Key-Value Store and MCP
- [React](https://react.dev), [Vite](https://vite.dev), [Tailwind CSS](https://tailwindcss.com) and [Motion](https://motion.dev), MIT licence
- [Bricolage Grotesque](https://fonts.google.com/specimen/Bricolage+Grotesque) via Fontsource, SIL Open Font Licence

This repository does not include a licence file yet.
