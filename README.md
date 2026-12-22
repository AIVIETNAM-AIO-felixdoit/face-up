![Face Up](docs/banner.jpg)

# Face Up

**Face Up shows a software team where they read the same Jira ticket differently, before anyone writes code.**

![Atlassian Forge](https://img.shields.io/badge/Atlassian-Forge-2447d8)
![Rovo agent](https://img.shields.io/badge/Rovo-agent%20and%205%20actions-14171f)
![Atlassian MCP](https://img.shields.io/badge/Atlassian-MCP%20tools-d93f24)
![Codegeist 2026](https://img.shields.io/badge/Codegeist-2026-f2b705)

- **[Install Face Up in Jira](https://developer.atlassian.com/console/install/7ba67f8a-7e4d-408e-9fdf-fc188ccaa32c?signature=AYABeIAvoendZX7OrdQyVsqJfrQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBI0k24574Kp3jqScH%2FGtqjwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDKmDKCmrCArlsF71OgIBEIA7F3wzTVwCuLYfVssWzLft9uAAk5ToyURE6QtOREPpAV676oSHWSvPJ4msmHnSHibNNCR%2BISjomPs4AngAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEpvjj%2BR6w3Ul7lKHJxmCcrAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM4EBz%2BF5Ne27S1gsGAgEQgDvPoTqdEk1j1jc56ozQ%2BliDk5NvmE%2BIcAQkda3p8uNSCC6eDljSneJuY0KtsvjBfoGtOOzAV%2Fsx7Ih82wAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAd3%2BDC%2Fmx%2B%2BDffhl6AbYAYQAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAxVw3HODjwJ12gt6QgCARCAO4lKdd5IfE41MQoI%2BDSlb%2BRfAYhDAomPaX5SnMzYDTvbwcL0OKO8fR8UaJon7fDA6J%2BfwY1m86%2FF5sngAgAAAAAMAAAQAAAAAAAAAAAAAAAAAPy9mri2vFMEEo3uCmmFWOP%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLYbi00IZG5Kq5vzkm7xx4Mnc5pXilddhryaptRSG9Mk3qquu3bxLqCdmRjx%2F8hq6T6DZQi4PSPlTIjoZO8FQuMe9U%3D&product=jira)**: needs a Jira admin, free, no keys to set up
- **[Demo video](https://youtu.be/itOrc5GXYfE)**: under three minutes, recorded in a real Jira site
- **[Devpost submission](https://devpost.com/software/face-up)**: write-up and gallery
- **[Privacy](PRIVACY.md)**: what the app stores and where
- Built during **[Codegeist 2026](https://codegeist2026.devpost.com)** (Devpost, December 2026). All the code is new.

## The problem

A ticket says "Customers can cancel anytime." Product, engineering and QA all read it, and all three say it is clear. Then a customer who paid $120 for a year cancels after six months, and it turns out product meant "keep access, no refund", QA expected a credit, and engineering built "access ends now".

Nobody asked, because nobody knew there was a question. Refinement meetings miss this because the first person to speak sets the answer for everyone else. A coding agent makes it worse: it reads the same vague sentence, picks one meaning, and starts building without telling you it had a choice.

Tools that lint tickets look at the text. The gap is in the people reading it.

## What it does

Open Face Up inside any Jira ticket. A Rovo agent reads the ticket and finds two to four situations it leaves open, each one a concrete moment with real numbers and a quote of the sentence that sounded clear. Everyone who will build or check the ticket answers on their own, and so does the AI. When the team is ready, all the cards turn over at once.

![Four readers, four different products](docs/reveal.png)

If everyone gave the same answer, that situation is settled and there is nothing to discuss. If not, the team picks one and writes a line about why. Then:

- the rule is written into the ticket description, next to the acceptance criteria
- the ticket is allowed to move to In Progress, which Jira refused until now
- you can ask the same AI to read the ticket again and see whether it now gives the team's answer
- any coding agent can ask for the agreed rules over Atlassian MCP
- if somebody edits the ticket later, the agreement stops counting and the hold comes back

On our sample ticket, in one real run, Rovo gave the team's answer on 1 of 3 situations before the rules were written down, and on 3 of 3 after. That is one run on one ticket, not a benchmark.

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

The rules live in [`src/lib/logic.ts`](src/lib/logic.ts), which has no Forge code in it, so it can be tested on its own. The resolver, the validator and the actions are in [`src/index.ts`](src/index.ts), the workflow edit is in [`src/lib/gate.ts`](src/lib/gate.ts), and the agent's instructions are in [`prompts/agent.txt`](prompts/agent.txt).

Three choices are worth knowing about. Answers stay on the server until the reveal: the browser is only told who has answered. The agent must quote the ticket word for word, and the app rejects a situation whose quote is not really there. And if Face Up itself fails, the validator lets the ticket through, because a bug in this app should not freeze somebody's board.

## Try it in five minutes

You need a Jira site with Rovo turned on, and a Jira admin account.

1. Install the app from the link at the top and open **Apps > Face Up**.
2. Choose **Set up the demo**. This creates a separate project called Face Up demo, with one ticket and the hold switched on. Your other projects are not touched.
3. Open the ticket and move it to In Progress. Jira refuses and says why.
4. Open **Face Up** in the right-hand column of the ticket (under Apps) and choose **Read it yourself**. Pick Engineering, answer, and put your card face down.
5. Turn the cards over, settle what differs, then move the ticket again. This time it goes.
6. Choose **Ask the AI again**. Rovo opens and asks you to confirm before it saves its answers.

To run it on your own words, create any ticket, open Face Up and choose **Find what it leaves open**. Rovo asks for confirmation twice, once for the situations and once for its own answers.

For MCP, an admin first turns the app's tools on in Atlassian Administration, under Apps, then the site, then Connected apps. The server address is `https://mcp.atlassian.com/forge/7ba67f8a-7e4d-408e-9fdf-fc188ccaa32c`.

## What is real and what is a sample

| Part | In the demo ticket | In your own ticket |
| --- | --- | --- |
| Situations and the first AI answers | Recorded from a real Rovo run, labelled as recorded | Live Rovo run |
| Product and QA readers (Maya, Tom) | Invented, labelled "Sample reader" | Your teammates |
| Hold on In Progress, ticket edits, second AI reading | Live | Live |

The sample exists so one person can see a full table of cards without finding three colleagues.

## Run it from source

You need Node.js 22 or later and the Forge CLI.

```bash
npm install
npm --prefix static/app install
npm test
npm run build:ui
forge register
forge deploy
forge install
```

There are no environment variables and no keys. The AI runs on Rovo, so there is no LLM bill.

`npm test` runs eight tests over the parts that decide things: checking what the agent sends, grouping answers, settling what everyone read the same way, writing the rules into the ticket without touching the rest of it, noticing later edits, and the message Jira shows when a ticket is held.

## What went wrong on the way

The first version opened Rovo from inside the Face Up window. It worked in my script, which could click anything, and it was useless for a person: Rovo asks for confirmation in a side panel, and the window was covering the button. Now the window closes first and the ticket panel opens Rovo.

After settling the first situation, its cards stayed on screen underneath the second. Three neighbouring elements shared one React key, so React lost track of which to remove.

Rovo's early questions were too vague to disagree about. The prompt now demands one moment, real numbers, a closing question, and options that say what happens to both the access and the money. The checks in `parseSituations` send anything malformed back to the agent with a reason, so it can fix it.

## Limits

- Tested on one demo site, by one person playing the human reader. The live card turn is built on Forge Realtime, with a six-second refresh behind it, but it has not been tried with several people at once.
- The MCP server was tested with a small script as the outside client: it signed in with read access, listed the three tools and got the agreed rules for the demo ticket. It has not been used inside a coding agent such as an editor yet.
- The hold is added to transitions into the In Progress category. Projects that share a workflow share the hold, and the settings page says so before you turn it on.
- Rovo can miss a gap. Face Up helps a team find differences and does not prove there are none left.
- Ticket text goes to Rovo and stays inside Atlassian. The app calls no outside service.

## Libraries

React, Vite, Tailwind CSS, Motion, and the Bricolage Grotesque typeface (SIL Open Font License), with the Forge packages from Atlassian.
