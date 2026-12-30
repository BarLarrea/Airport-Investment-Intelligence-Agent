# Airport Investment Intelligence Agent: Design

## 1. Purpose and scope

The agent helps investment analysts explore potential airport expansion and modernization opportunities across the United States through natural language conversations.

It supports airport ranking and comparison, analysis of capacity utilization, operational congestion, passenger growth, flight distances, and indicators of unmet demand. Analysts can explore individual airports or broader geographic areas and ask follow-up questions.

The agent combines **deterministic analysis** with **AI-generated explanations**, presenting the underlying metrics where relevant and communicating data limitations and uncertainty.

> The scoring methodology is designed to support investment screening and prioritization, rather than determine project feasibility or financial profitability.

---

## 2. Architecture

The system has two separate processes that share one DuckDB file. The data pipeline prepares the data in advance, and the backend server answers questions from it.

![The chat page calls the backend server, which has three layers: the API, the AI agent and the deterministic calculations. A separate data pipeline prepares the data in DuckDB.](architecture.svg)

The data pipeline runs independently of the chat application and consists of four stages:

- **Extract.** Retrieves raw aviation data from the FAA and BTS.
- **Load.** Loads the raw data into DuckDB tables.
- **Validate.** Verifies that the required data is present and valid before it is transformed.
- **Transform.** Transforms the raw data into clean, structured tables used by the analytics layer.

The backend server answers the questions, and has three layers:

- **API layer.** Receives the question over HTTP, passes it to the agent, and then returns the answer to the client.
- **AI agent.** Receives the question and sends it to Claude, together with the chat history and the available tools. It then runs the tools that Claude asks for and sends back the results, in a loop, until Claude writes the final answer.
- **Deterministic calculations.** Compute scores, rankings, and analytical metrics independently of the AI model, ensuring consistent and reproducible results for the same data and configuration.

Airport scores are **precomputed at server startup** and stored in DuckDB. Question-specific metrics, such as flight distance distributions, are calculated on demand.

| Data source                             | Data provided                                                          | Acquisition method                           |
| :-------------------------------------- | :--------------------------------------------------------------------- | :------------------------------------------- |
| FAA Aviation Facilities                 | Airport identifiers, names and geographic locations                    | Public REST API                              |
| BTS T-100 Segment                       | Monthly route-level departures, seats, passengers and flight distances | Automated download                           |
| BTS On-Time Performance                 | Flight delays, taxi times and cancellations                            | Automated download                           |
| BTS Master Coordinate                   | Airport identifiers and coordinates for matching BTS and FAA records   | Automated download                           |
| FAA Airport Construction Impact Reports | Dates of runway closures                                               | Manual extraction from published PDF reports |

> The analysis covers **October 2025 through September 2026**. Year-over-year passenger growth is calculated against the preceding 12-month period.

---

## 3. Scoring methodology

Each airport gets three scores from 0 to 100. The overall score is their weighted average.

![Saturation: 60%; Operational pressure: 25%; Passenger growth: 15%.](scoring-weights.svg)

- **Saturation:** how full are the flights?
- **Operational pressure:** how much time do aircraft lose at the airport?
- **Passenger growth:** are more people flying than a year ago?

### Saturation

| Part                                                              | Weight |                  |
| :---------------------------------------------------------------- | -----: | :--------------- |
| **Occupancy:** seats that were occupied during the year           |    70% | `██████████████` |
| **Intensity:** how far the occupancy rose above 80% in each month |    25% | `█████`          |
| **Persistence:** share of the months with at least 85% occupancy  |     5% | `█`              |

### Operational pressure

| Part                                                    | Weight |           |
| :------------------------------------------------------ | -----: | :-------- |
| **Taxi-out:** extra taxi time before takeoff            |    35% | `███████` |
| **Taxi-in:** extra taxi time after landing              |    35% | `███████` |
| **Arrival delay:** delays caused by the aviation system |    30% | `██████`  |

Taxi time is compared with the fastest trips at the same airport, so large airports are not penalized for longer distances.

### Passenger growth

The number of departing passengers is compared with the year before. No change gives 50 points, growth adds points, and a decline takes them away.

| Change in passengers   | Score |                        |
| :--------------------- | ----: | :--------------------- |
| Growth of 25% or more  |   100 | `████████████████████` |
| Growth of 10%          |    70 | `██████████████`       |
| No change              |    50 | `██████████`           |
| Decline of 10%         |    30 | `██████`               |
| Decline of 25% or more |     0 |                        |

### Why these weights?

The weights are based on business judgment, and were not validated against the results of real investments. We compared several sets of weights on the real data, but this does not replace a deeper business analysis. All the weights and limits are in one settings file, so they can be changed at any time.

#### Example: Bangor and Boston

| Airport      | Saturation | Operational pressure | Passenger growth | Overall score | Departing passengers |
| :----------- | ---------: | -------------------: | ---------------: | ------------: | -------------------: |
| Bangor (BGR) |      61.70 |                37.31 |            69.31 |     **56.74** |              470,173 |
| Boston (BOS) |      60.45 |                46.66 |            46.63 |     **54.93** |           20,942,153 |

Bangor ranks higher because it is growing, while Boston lost passengers. The score does not depend on the size of the airport, so the agent also shows its size group: Bangor is a very small airport and Boston is a large one. The need is similar, but the scale of the investment is very different.

The ranking includes airports with at least **100,000 departing passengers** a year, so that it compares airports with enough traffic. In total, **229 airports** are ranked. An airport with missing data gets no overall score, and the agent gives the reason.

---

## 4. Where and how AI is used

The model understands the question and explains the result. **All the calculations are deterministic and are done by the code, not by the model.**

1. The model reads the question and the earlier messages, and chooses a tool.
2. The code checks the input, runs the deterministic calculation and returns the numbers.
3. The model asks for another tool, or writes the answer.
4. The page shows the answer, with a table that comes directly from the code.

The agent combines these tools to answer open questions about airports, states and regions across the United States:

| Tool                      | What it returns                                                        |
| :------------------------ | :--------------------------------------------------------------------- |
| `findExpansionCandidates` | A ranking of airports in some states, a region or the whole country    |
| `findAirportDetails`      | The numbers behind the scores of specific airports, for comparing them |
| `findFlightDistances`     | The share of short, medium and long flights                            |
| `findUnmetDemand`         | Signs of unmet demand, compared with the national average              |

### Safeguards

- **Controlled access.** The model has no direct access to the database. It can only use the tools.
- **Validated requests.** An invalid request is returned to the model with an explanation, so it can correct it.
- **Bounded work.** Each question has a time limit and a limit on the number of steps.
- **Clear instructions.** The model is instructed to take every number from the tools, to state the limits of its answer, and to stay within its subject.

### Choosing the model

We compared Claude Opus 5.6 and Claude Haiku 5.5 on the same set of questions. Both chose the right tools, but Haiku's explanations were sometimes unclear or inaccurate. Opus is therefore the default, even though it requires more resources.

---

## 5. Key tradeoffs

| Decision                                              | Instead of                                     | What we gained                                                                   | What we gave up                                                                      |
| :---------------------------------------------------- | :--------------------------------------------- | :------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------- |
| Prepare the data in advance                           | Calling the public websites for every question | Fast answers that do not depend on external websites                             | The data is only as recent as the last pipeline run                                  |
| Calculate the scores on every server start            | Calculating them only after the pipeline runs  | The scores always match the current weights and formulas                         | The server takes a few more seconds to start                                         |
| Keep all the data in one local DuckDB file            | A separate database server                     | No separate database server to install or maintain                               | It fits one server, and not several at the same time                                 |
| Rank airports by need, regardless of their size       | Giving larger airports a higher score          | Small airports with a strong need are not hidden behind large ones               | The score does not show the scale of the investment, so the size is shown next to it |
| Measure congestion by the minutes lost at the airport | Combining them with how full the flights are   | Congestion has one clear meaning: pressure at the airport itself                 | Terminal crowding and passenger-side congestion are not captured                     |
| Use Claude Opus 5.6 by default                        | Claude Haiku 5.5                               | Clearer and more accurate explanations, with the same instructions and questions | Cheaper usage (Opus has a higher inference cost per question)                        |

---

## 6. Assumptions and limits

- **No financial data.** The score does not include costs, income or return on investment.
- **The whole airport, not the terminal.** We have no data on gates, terminals or runway capacity, so the score does not show what should be built.
- **Domestic delays only.** The delay data covers domestic flights of the large airlines. A delay can also start at another airport.
- **Unmet demand is not measured directly.** Our data does not include a direct measure of it, so the agent shows signs of it and not a number.
- **Growth compares two years.** One unusual event can affect the result.
- **Long haul means more than 4,000 km.** There is no single binding definition. The project adopts the classification that IATA uses in its [report on air connectivity in the United States](https://www.iata.org/en/iata-repository/publications/economic-reports/regional-air-connectivity-in-the-united-states/) (note 3), and a question can ask for another distance.
- **Conversations are kept in memory.** This fits a prototype with one server. A production version would save them in a database.
