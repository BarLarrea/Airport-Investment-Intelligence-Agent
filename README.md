# Airport Investment Intelligence Agent

A chat agent that helps investment analysts find airports in the United States that may need expansion. The code calculates every score, ranking and metric deterministically from public FAA and BTS data. Claude understands the question, chooses which calculations to run, and explains the results in plain language.

The analysis covers October 2025 through September 2026, and passenger growth is compared with the 12 months before.

The scoring method, the architecture, the tradeoffs and the limits are described in the [design document](docs/DESIGN.md).

## Demo

A one-minute tour of the app, with narration.

https://github.com/user-attachments/assets/0d704440-c2e0-4eaf-a6ce-c0c4ebfc3f75

## Features

- **Expansion candidates.** Ranks the airports of a state, a region or the whole country.
- **Airport comparison.** Compares congestion, passenger growth and how full the flights are.
- **Flight distances.** Shows the share of short, medium and long flights from an airport.
- **Unmet demand indicators.** Shows signs of unmet demand, such as cancellations, delays and nearly full flights. The demand is inferred from them, not measured directly.
- **Follow-up questions.** Remembers the conversation, so a question can build on the previous one.
- **Data-grounded answers.** Adds a table to each analysis, with numbers that come directly from the code and not from the model.

![An answer about the long-haul flights out of Anchorage, next to a table of the exact numbers](docs/chat-answer.png)

Example questions:

- Which airports in New England are strong candidates for terminal expansion?
- Compare LA and Santa Ana airport congestion levels.
- What is the percentage of long haul flights out of Anchorage airport?
- What is the unmet flight demand in SFO airport and why?

## Tech stack

| Part     | Technologies                 |
| :------- | :--------------------------- |
| Backend  | Node.js, TypeScript, Express |
| Frontend | React, TypeScript, Vite      |
| Database | DuckDB                       |
| AI       | Claude API                   |

## Getting started

You need [Node.js](https://nodejs.org) 24 or later and an [Anthropic API key](https://platform.claude.com).

### 1. Install the backend

```bash
cd backend
npm ci
```

### 2. Create the `.env` file

Create a file named `.env` in the `backend` folder:

```bash
ANTHROPIC_API_KEY=your-api-key
PORT=3000
CLAUDE_MODEL=claude-opus-5-6
```

Only the API key is required. The other two lines show the default values. To use another Claude model, change `CLAUDE_MODEL` and restart the backend. The code does not need to change.

### 3. Build the database

**Option A: use the prepared raw files (recommended).**

1. Download `raw-data.zip` (about 170 MB) from the [release page](https://github.com/BarLarrea/Airport-Investment-Intelligence-Agent/releases/tag/raw-data-2026-09).
2. Create the folder `backend/data` and extract the file into it, so that the files are in `backend/data/raw`. Leave the zip files inside it as they are, because the pipeline reads them directly.
3. Build the database:

```bash
npm run etl:skip-download
```

This runs the whole pipeline except the download, and usually takes less than a minute.

**Option B: download everything from the public sources.**

```bash
npm run etl
```

This creates the `backend/data` folder automatically and downloads the files into it. It takes several minutes, depending on your hardware and internet connection.

Both options create a local DuckDB file of about 550 MB, and are needed only once.

### 4. Start the backend

```bash
npm run dev
```

### 5. Start the frontend

In a second terminal, from the project folder:

```bash
cd frontend
npm ci
npm run dev
```

Open <http://localhost:5173> and ask a question.

## Project structure

```text
backend/
├── data/              The database and the raw files (not in git)
├── evaluation/        Comparison of Claude models
├── manual-data/       Runway closures, collected from FAA reports
├── src/
│   ├── agent/         The conversation with Claude, and its tools
│   ├── analytics/     The deterministic scores and metrics
│   ├── api/           The HTTP layer
│   ├── config/        Weights, limits and shared settings
│   ├── database/      The DuckDB connection and queries
│   ├── etl/           The data pipeline
│   └── server.ts      Starts the server
└── tests/             Automated tests
docs/                  The design document
frontend/              The chat page (React)
```

The `data` folder is created when you build the database.

## Agent logs

The backend prints a log of every question to the terminal, so each step of the agent can be followed. For example:

```text
[3f2a91c0] Step 1: tool_use, 2.10 seconds, 5200 input tokens, 95 output tokens
[3f2a91c0] Tool findAirportDetails {"airports":["LAX","SNA"]}: succeeded, 0.02 seconds
[3f2a91c0] Step 2: end_turn, 3.40 seconds, 6100 input tokens, 480 output tokens
[3f2a91c0] Answered in 5.52 seconds
```

The log shows which tools Claude asked for and with what input, how long each step took, and how many tokens it used. If a tool input was wrong or a question failed, it also shows the reason. Each line starts with the first characters of the conversation ID.

## Testing and evaluation

Run both commands from the `backend` folder.

**Tests** check the code. They do not need an API key or the database.

```bash
npm test
```

**Evaluation** checks the answers of the agent. It sends a fixed set of questions to the model that is set in `CLAUDE_MODEL`, so it needs the database and uses paid API calls.

```bash
npm run evaluate
```

The result is a report in `backend/data/evaluation`. For each question, it shows the expected answer, the answer of the agent, and two automatic checks: whether the right tool was used, and whether the answer contains numbers that the agent did not receive.

Two example reports are included, one for each model that we compared:

- [Claude Opus 5.6](backend/evaluation/reports/claude-opus-5-6_2026-12-30T14-38-12.md)
- [Claude Haiku 5.5](backend/evaluation/reports/claude-haiku-5-5_2026-12-30T14-40-09.md)
