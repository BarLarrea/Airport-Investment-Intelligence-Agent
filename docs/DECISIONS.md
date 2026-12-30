# Decision log

Approved decisions, in order. Each entry is added once the decision is approved. The design document is built from this file.

## D-001 · Split the repository into backend and frontend

Date: 2026-12-23
Decision: Two top-level folders, `backend/` and `frontend/`. The TypeScript and Express setup lives in `backend/`.
Why: The server, data pipeline and chat UI have separate dependencies and build steps. Each folder can be installed, run and reviewed on its own.
Rejected: A single package that holds both.
Revisit if: The frontend ends up served as static files that need no build of their own.

## D-002 · One folder per ETL stage, data inside the backend

Date: 2026-12-23
Decision: `backend/src/etl/` holds one folder per stage: `extract/`, `transform/`, `load/`. A stage folder is created when its stage is built. Pulled data is stored under `backend/data/`, which is ignored by git.
Why: Each stage has one job, and the pipeline order is visible in the folder tree. Only the backend reads the data.
Rejected: Stage folders directly under `src/`. Keeping the data folder at the repository root.
Revisit if: Another part of the repository needs to read the raw data.

## D-003 · FAA NTAD Aviation Facilities as the airport reference source

Date: 2026-12-23
Decision: Airport identity and location come from the FAA NTAD Aviation Facilities layer, an ArcGIS REST API.
Why: It is an official, public REST API with no key. It supports server-side filtering (`where`) and column selection (`outFields`), returns JSON, and is updated every 28 days. Verified on 2026-12-23: 19,451 facilities, data last edited 2026-11-28.
Rejected: None evaluated.
Revisit if: The layer is retired or its fields change.

## D-004 · Pull only Part 139 airports, filtered by the API

Date: 2026-12-23
Decision: Request only airports with an FAA Part 139 certificate: `FAR_139_TYPE_CODE <> ''`.
Why: Part 139 airports are the ones certified for commercial passenger service. The filter returned 520 of 19,451 facilities. The rest are mostly private airfields, heliports and seaplane bases. The API applies the filter, so one request returns everything (limit: 2,000 rows per request).
Rejected: Pulling all 19,451 facilities and filtering locally.
Revisit if: We need airports without a certificate, for example small destinations in the BTS flight data.

## D-005 · Eleven columns from the FAA layer

Date: 2026-12-23
Decision: Keep `SITE_NO`, `ARPT_ID`, `ICAO_ID`, `ARPT_NAME`, `CITY`, `STATE_CODE`, `LAT_DECIMAL`, `LONG_DECIMAL`, `FACILITY_USE_CODE`, `FAR_139_TYPE_CODE` and `EFF_DATE`, out of about 98.
Why: Each column has a use. Identifiers join to other FAA layers (`SITE_NO`) and to BTS flight data (`ARPT_ID`). Name, city and state resolve questions such as "Santa Ana" and "New England". Coordinates find nearby airports, for example around LA. Certificate type and public or private use classify the airport. `EFF_DATE` is the date from which the FAA data is in effect, so answers can state how current the airport data is (added 2026-12-24).
Rejected: `SITE_TYPE_CODE` and `ARPT_STATUS`. With the D-004 filter, all 520 rows hold the same value (airport, operational).
Revisit if: The filter changes and these columns start to vary.

## D-006 · Keep private-use airports in the data

Date: 2026-12-23
Decision: Do not exclude private-use airports during extraction. Whether they are investment candidates is decided in the ranking stage.
Why: An exclusion during extraction is invisible to the analyst. In the ranking stage, the agent can say why an airport was left out. The rows also keep names and locations for BTS destinations, such as flights from Anchorage to Red Dog. Two of the 520 airports are private-use: Red Dog (DGG, AK) and Kapalua (JHM, HI).
Rejected: Adding `FACILITY_USE_CODE = 'PU'` to the extraction filter.
Revisit if: Not expected.

## D-007 · Store raw responses exactly as the source delivered them

Date: 2026-12-23 (revised 2026-12-24)
Decision: Extraction saves each API response unchanged (for FAA: the JSON body as received) at a fixed path. Each successful pull replaces the previous file. The file is written to a temporary file first and then renamed, so a failed pull never replaces a good file. No metadata file is kept. Validation and conversion to a table happen in the transform stage.
Why: A bug in the transform can be fixed and rerun on the same file without calling the source again. The FAA layer changes every 28 days, so a new pull may return different data. JSON keeps details that a CSV loses, such as the difference between `null` and an empty string, and numbers as numbers. Extract only fetches and saves, so each stage can be tested on its own. A metadata file would only repeat what is already available: the retrieval time is the file's modification time, the request comes from the config files (tracked in git), size and hash can be computed from the file, and FAA's own data date is the `EFF_DATE` column (D-005).
Rejected: Converting the JSON to CSV during extraction. A `meta.json` next to each raw file (dropped on 2026-12-24). A folder per retrieval date, which keeps history but makes the transform look up the latest folder. A second request for the layer's last edit date (dropped on 2026-12-24): it records when the layer was published on ArcGIS (2026-11-28) rather than FAA's effective date (2026-11-26).
Revisit if: We need to compare pulls over time, or a source's request parameters change between runs.

## D-008 · Use BTS T-100 Segment (All Carriers) as the traffic source

Date: 2026-12-26
Decision: Traffic data comes from the BTS T-100 Segment (All Carriers) table on TranStats, for the years 2024 to 2026, downloaded one full year per request. All service classes are kept, including cargo. Filtering happens in the processing stage.
Why: Each row holds one carrier's monthly flights, seats, passengers and distance on one route, so a single source gives both airport totals (passengers, load factor) and route distances, which the long-haul question needs. Keeping cargo matters: in August 2026, 38% of all departures from Anchorage were 2,500 miles or longer, against 12% of passenger departures. Comparing the latest 12 months (to September 2026) with the 12 before them needs data from October 2024. A trial download of 2025 took about 60 seconds and returned 571,262 rows (6.3 MB zipped). For July to December 2025, departures, passengers and seats matched the BTS airport summary table in 5,501 of 5,507 airport-months.
Rejected: The BTS "T100 Segment Summary By Origin Airport" table on data.bts.gov. It has an API, but no routes, only average distances.
Tradeoff: TranStats offers this table through a download form, not an API, so a change to the page can break the download.
Revisit if: BTS changes the form or publishes route-level data through an API.

## D-009 · Request eleven T-100 columns, by flight segment

Date: 2026-12-26
Decision: Request YEAR, MONTH, ORIGIN, DEST, DEST_CITY_NAME, UNIQUE_CARRIER, CLASS, DISTANCE, DEPARTURES_PERFORMED, SEATS and PASSENGERS. DEST is the next stop of the aircraft, not the passenger's final destination.
Why: These columns cover traffic growth, load factor, route distance, the passenger and cargo split, and which carrier changed its service. Segment data fits a capacity question, because a connecting passenger also uses the terminal and a seat at the connecting airport.
Rejected: DEPARTURES_SCHEDULED, because it is not a reliable measure of cancellations (Alaska Airlines, Anchorage to Seattle, August 2026: 162 scheduled, 182 performed). Origin and destination countries and numeric airport IDs, which have no current use. The BTS DB1B ticket sample, which shows full passenger itineraries but is not needed for the ranking.
Limitation: The data does not separate local passengers from connecting ones.
Revisit if: The ranking needs to separate local demand from connecting demand.

## D-010 · Organize configuration by data source

Date: 2026-12-26
Decision: Each data source has one config file under `backend/src/etl/config/`, with its URL, columns, request settings, timeout and storage path. `appConfig.ts` keeps technical settings shared by the application. `businessConfig.ts` keeps business settings and analysis policy shared by the sources, such as the years of traffic data. This replaces the split by kind, and `dataSources.ts` is removed. Settings that serve only one part of the project sit inside that part: the data sources in `etl/config/`, and the Claude model in `agent/claudeConfig.ts`. Only shared settings are in `backend/src/config/`.
Why: Settings that change together sit together. If BTS changes its download form, the URL and the columns change in one file. A source can be read in one place, and a new source adds a file instead of edits to three files.
Rejected: Splitting by kind (technical, business, URLs), which spread each source over three files. A shared config type or a source registry, which two sources do not need.
Changed on 2026-12-29: The source files moved from `backend/src/config/sources/`. That folder looked shared by the whole project, but only the ETL used it. They are not inside `etl/extract/`, because the load stage reads them too.
Tradeoff: A source file mixes technical settings with choices about which data we pull, such as the FAA Part 139 filter. There is no single file that lists all the URLs or timeouts.
Revisit if: Several sources start repeating the same settings.

## D-011 · Build the database in DuckDB: load, validate, clean, save

Date: 2026-12-26
Decision: The raw files are loaded into the tables `raw_faa_airports`, `raw_bts_airports` and `raw_bts_traffic`, validated there, and cleaned with SQL into the tables `faa_airports` and `bts_route_traffic`. All the tables are kept in one DuckDB file, `backend/data/airports.duckdb`. Column types are declared at load time, so a value of the wrong type fails the load. SQL checks then cover the content, such as empty or duplicate airport codes, months outside 1 to 12, and negative counts. A failed check stops the run with a clear message and leaves the existing `faa_airports` and `bts_route_traffic` tables unchanged. Cleaning removes rows with zero departures, merges split rows (D-012) and aligns airport codes that differ between the FAA and BTS.
Why: The traffic files hold about 1.5 million rows, and filtering and summing them is what SQL does well. DuckDB runs inside the application with no server and reads CSV and JSON directly. Keeping the raw tables lets us open them and compare them with the cleaned ones when a number looks wrong. Validation runs after the load, inside DuckDB, so the files are read only once and each check is a short query instead of a loop over 1.5 million rows. It still runs before the clean tables are created, so invalid data never reaches the analysis.
Rejected: Cleaning row by row in TypeScript. Validating the files in TypeScript before the load, which would read them twice. Temporary raw tables, which would keep the file smaller but could not be inspected after a run. Silently skipping invalid rows, which would make totals wrong without anyone noticing.
Revisit if: The data no longer fits on one machine, or several processes need to write to the database.

## D-012 · One traffic row per carrier, route, month and service class

Date: 2026-12-26
Decision: T-100 rows that share the same carrier, route, month and service class are summed into one row. Average seats per flight (seats divided by passenger departures) is one of the analysis metrics.
Why: BTS can split the same service over several rows, for example by aircraft type, and we do not request the column that tells them apart. One row per service gives each row a clear meaning and does not change any total. Average seats per flight hints at the kind of investment an airport needs: small aircraft leave room to grow with larger ones, while large, full aircraft suggest growth needs more flights.
Rejected: Adding the aircraft type column. It would show the aircraft mix within a route, but needs another download and a code lookup table, and average seats per flight is enough for ranking.
Limitation: The metric is only a hint, because we have no data on gates or runway capacity.
Revisit if: The analysis needs to separate wide-body from narrow-body aircraft.

## D-013 · Match BTS and FAA airport codes by code and location

Date: 2026-12-27
Decision: Traffic rows use the FAA airport code. The table `airport_codes` translates each BTS code to an FAA code, using the coordinates in the BTS Master Coordinate table, a third data source. It is built in two steps. First, codes that are the same in both sources are matched if their coordinates are close (`exact`). Then, only codes without such a match are compared by coordinates alone (`geographic`). Close means less than 0.02 degrees apart in both latitude and longitude. Only codes that appear in the traffic data are included, only locations in effect since the first traffic year are used, and a code that fits more than one airport is left out.
Why: The FAA and BTS use different codes for some airports. Mesa Gateway is IWA at the FAA and AZA at BTS, so joining on the code alone would show an airport with 2.8 million departing passengers as having none. Codes also change over time: West Palm Beach is PBI in BTS data until July 2026 and DJT from August 2026. The same code can even mean two airports: SAW is Marquette, Michigan at the FAA and Istanbul at BTS, so an equal code is not enough without a location check. On the 2024 to 2026 traffic, 23 codes are matched by location, no code fits two airports, and limits of 0.01, 0.02 and 0.03 degrees give the same 23.
Rejected: A hand-written list of code replacements. A `bts_code` column in `faa_airports`, because one airport can have two BTS codes. Calculating distances in miles and searching for the nearest airport, which gave the same result with more code.
How we got here: Claude first proposed the hand-written list, based on its own check of city names and route distances. The developer rejected it, because "Claude checked and decided" is not a reason that can be defended, and asked for a justification that can be. That led to the official BTS table. The developer then rejected the distance calculation as too complicated, which led to the plain comparison of coordinates. Finally, the developer defined the two steps and asked to review every match with a different code before any code was written. That review exposed four wrong matches, three heliports and a seaplane base next to large airports. None had traffic, so the table is limited to codes that appear in the traffic data.
Revisit if: BTS stops publishing the table, or a heliport or seaplane base close to an airport starts to appear in the traffic data.

## D-014 · Keep both the BTS and the FAA code in the traffic table

Date: 2026-12-27
Decision: `bts_route_traffic` holds two codes for the origin and two for the destination: the original BTS code and the FAA code from `airport_codes`. The FAA code is empty when the airport is not in the FAA list. The analysis joins to `faa_airports` by the FAA code only.
Why: Many flights go to airports outside our list, such as London (LHR), and they matter for long-haul questions. Writing BTS and FAA codes into one column would mix up airports: SAW would mean both Marquette and Istanbul. The BTS code still shows where a flight went.
Rejected: One column with the FAA code where it exists and the BTS code otherwise. Removing flights to airports outside the FAA list.
Revisit if: The airport list grows to cover the airports that are now outside it.

## D-015 · Use BTS on-time data for delays and congestion

Date: 2026-12-27
Decision: Delay data comes from the BTS Marketing Carrier On-Time Performance table, one row per flight, for the 12 months from October 2025 to September 2026. Only the needed columns are requested, including the scheduled and actual departure and arrival times. Months are downloaded up to four at a time, and a month that already has a valid file is skipped. The congestion metric itself is not defined yet.
Why: Traffic counts alone do not show congestion, because a larger airport also has more capacity. Taxi-out time, delays and cancellations show how an airport copes with its traffic. A full year is needed because congestion changes with the season, and it ends in the same month as the T-100 data. The scheduled and actual times allow an analysis by hour of the day.
Rejected: A summary table of delays by airport and month, which is smaller but has no taxi times. The ready-made monthly files (PREZIP), which hold all the columns: 38 MB for a month instead of 10 MB, from a slow server. The FAA ASPM system for international flights: it has taxi times, but we could not confirm that its public reports include international flights, and the site did not respond to automated requests.
Limitation: The table covers flights inside the US by large US airlines. In August 2026 it held 77% of the scheduled passenger departures that T-100 shows for Los Angeles, 81% for San Francisco and 96% for Santa Ana. Taxi-out times of these flights still reflect the congestion of the whole airport, because all flights share the same runways. Of the 520 airports, 150 have no on-time data. They carry 0.2% of the passengers, because the large airlines that must report hardly fly there. The main exception is New Haven (HVN), with 734 thousand departing passengers in 12 months. An airport without on-time data must be shown as "no data", not as an airport without delays.
Revisit if: The analysis needs delays of international flights, or a longer period.

## D-016 · Use DOT average fares as supporting evidence, outside the score

Date: 2026-12-27
Decision: Average fares come from the DOT Consumer Airfare Report, Table 1a, from 2024 on. They support the explanation of demand, mainly for San Francisco, and are not part of the airport score. Fare changes are calculated in code, on the same routes, and always shown next to the change on all the routes in the table. The agent explains the numbers and does not calculate them.
Why: A rising fare together with full flights can hint that demand is higher than supply. The table is already summarized, is served by a public API with no key, and downloads in seconds. The comparison matters: from the second quarter of 2025 to the second quarter of 2026 fares on San Francisco routes rose 18.7%, but fares on all the routes in the table rose 17.0%.
Rejected: The raw ticket survey (DB1B), about 100 MB for each quarter. Fares inside the score, because many airports have none.
Limitation: Only routes that touch a city with several airports are included. The table has 160 airports, without Anchorage and with few routes for some others, such as Hartford. The ticket sample grew from 10% to 40% in July 2025, so part of a change across that date may come from the new method. A higher fare can also come from less competition or fewer seats.
Revisit if: Fares are needed for every airport.

## D-017 · Measure how full the seats are with a saturation score

Date: 2026-12-28
Decision: The saturation score, from 0 to 100, shows how much demand presses on the seats an airport already offers. It uses scheduled passenger departures in the latest 12 months, October 2025 to September 2026. Each route is scored first, with all its carriers together, from three parts:

| Part | Weight | Calculation |
| --- | --- | --- |
| Occupancy | 70% | Passengers divided by seats, for the whole year |
| Intensity | 25% | 0 in a month with up to 80% occupancy, then 100 × ((occupancy − 80) / 20)², averaged over the months by seats |
| Persistence | 5% | Share of the 12 months with at least 85% occupancy |

The airport score is the average of its routes, weighted by their seats in the year. The function `calculateSaturation` in `backend/src/analytics/metrics/` returns every airport with its score and its three parts, so the agent can explain a result without calculating anything itself. The weights and limits are in `businessConfig`.
Why: Yearly occupancy alone can hide months in which flights were nearly full. The squared formula gives more meaning to each extra percent as flights get closer to full. Weighting by seats keeps a tiny route with full flights from changing the score of a large airport. Seasonal routes are included, with persistence always out of 12 months.
Rejected: Weights of 70/20/10. Among airports with at least one million departing passengers, persistence then changed the ranking more than intensity did. With 70/25/5 the order is occupancy, intensity, persistence. Intensity and persistence also measure almost the same thing (correlation 0.96), so persistence gets a small weight. A minimum number of active months for a route, because it would remove seasonal demand. Saving the scores in database tables, because the calculation for all the airports takes less than a tenth of a second, and saved scores could stay out of date after a weight or the data changes. D-033 later replaced this last point.
Data rules: Flights that land where they took off are left out, because they are not a route: about 587,000 seats with almost no passengers. Occupancy is limited to 100%, because three small routes report slightly more passengers than seats in one month. A destination whose BTS code changed during the year, such as West Palm Beach, stays one route. The ETL stops if a whole month has no scheduled passenger flights.
Limitation: The weights and limits are business assumptions that can be adjusted. The score does not prove unmet demand or a need to expand: flights can also be full because airlines cut seats. The ranking is close to a ranking by occupancy alone (correlation 0.98). Very small airports can reach the top with a few full routes, so airports should be compared with others of similar size. A month that one airline did not report, such as Air Canada in June 2026, looks like a month without its flights and can slightly lower persistence.
Revisit if: The weights are calibrated against real expansion projects, or the comparison groups by airport size are decided. Once the agent works, review whether persistence is needed: with 70/30 for occupancy and intensity alone, the top 10 airports stay the same and an airport moves about one place on average.

## D-018 · Separate the chat backend into layers, with the model outside the business logic

Date: 2026-12-28
Decision: The ETL and the chat server are two separate processes that share only the DuckDB file, and the server only reads it. A question passes through `api/`, which holds the router and the controller, then `agent/` and `agent/tools/`, then `analytics/`, which holds `services/` and `metrics/`, and `database/`, which holds the connection and the repositories. Calls to the model provider are in one file inside `agent/`, because only the agent uses it. The model chooses which operation to run and explains the result. The code does all the calculations, and works without the model. The response holds the results of the operations next to the model's text. Each layer has its own folder, even with a single file, and is created only when a feature needs it. Only the repositories read the database (D-034). Services and metrics call them and never receive a connection.
Why: The numbers and the ranking stay the same for the same data, and can be tested without a model or an API key. The provider can be replaced without touching the calculations. A folder for each layer shows the role of every file from the folder tree alone. Showing the results next to the text lets the analyst check the numbers the model quotes.
Rejected: Calculating or writing SQL in the model, because the results could change from one answer to the next.
How we got here: Claude suggested fewer layers, without `repositories/` and `clients/` and with one folder for all the HTTP code. The developer kept them as separate folders, because a clear place for each role makes the project easier to follow, and will merge folders that turn out not to be needed. On 2026-12-29 the developer moved the calls to the model from `clients/` into `agent/`, so that everything about the agent is in one place. On the same day the developer joined `routes/` and `controllers/`, with one small file each, into `api/`. It is the entry point to the agent, as in the guide [Node.js Best Practices](https://github.com/goldbergyoni/nodebestpractices/blob/master/sections/projectstructre/createlayers.md). The services and metrics moved into `analytics/`, because only the tools of the agent call them and they work together. The repositories moved into `database/`, next to the connection, because they only read data and calculate nothing. This follows [Martin Fowler](https://martinfowler.com/bliki/PresentationDomainDataLayering.html): the top folders follow the subjects of the system, and the layers are inside them.
Still open: The tools. The choice of model is in D-023, and where the conversation is stored is in D-026.
Revisit if: A layer only passes calls on.

## D-019 · Measure operational pressure in minutes, without a combined score yet

Date: 2026-12-28
Decision: The function `calculateOperationalPressure` in `backend/src/analytics/metrics/` returns three measures for every airport, from the on-time flights of the latest 12 months, October 2025 to September 2026:

| Measure | Calculation | Use |
| --- | --- | --- |
| Excess taxi time | Minutes above the airport's own baseline, the limit of the fastest 10% of its taxi times. Taxi in and taxi out are measured separately, and each is half of the result | Input for a future score |
| NAS delay | Minutes of arrival delay caused by the aviation system, divided by all the flights that landed | Input for a future score |
| Peak load | Excess taxi time in the four busiest hours, compared with the other hours | Explanation only |

The result keeps the numbers behind each measure, such as baselines, flight counts and the busiest hours, so the agent can answer follow-up questions. The scale and weights of a combined score are not decided.
Why: A plain average taxi time mostly shows how large an airport is, because the way to the runway is longer. Comparing each airport with its own fast trips removes that. NAS delay adds what taxi time does not show, such as flights held back on their way to a busy airport. Peak load shows when the pressure rises: in Los Angeles the excess grows from 5.8 to 8.3 minutes in the busiest hours, and in Santa Ana from 5.4 to 6.1.
Rejected: Counting NAS delay where the flight took off, which was the first proposal. It puts White Plains and Rochester among the eight highest airports of at least one million departing passengers, but not San Francisco, although flights to San Francisco lose 11.2 minutes on average, the most of all of them. Peak load as part of a score, because the same flights are already counted in the yearly average. The share of late flights, because it includes delays caused by the airline or by an earlier flight.
Limitation: The data covers domestic flights of the large airlines only. Snow makes some northern airports look busier: Syracuse is 17th of 105 by the yearly average, and 37th by its typical month. NAS delay is reported only for flights that arrive at least 15 minutes late, and part of it can arise on the way or at the other airport. For this reason, a difference of less than one minute in NAS delay between two airports means nothing. None of the measures shows whether more gates or runways would help.
Revisit if: The combined score is defined, or snow changes the answer to a question about northern airports.

## D-020 · Combine operational pressure into one score

Date: 2026-12-28
Decision: The operational pressure score, from 0 to 100, combines the measures of D-019. Each part gets points by its minutes: 0 lost minutes are 0 points, and 15 minutes or more are 100 points.

| Part | Weight | What it shows |
| --- | --- | --- |
| Taxi out, excess minutes | 35% | Queues before takeoff |
| Taxi in, excess minutes | 35% | Waiting between landing and the gate |
| NAS delay, minutes per arrival | 30% | Flights held back on their way to the airport |

The points and the minutes are returned next to the score. The scale and the weights are in `businessConfig`. The comparison of the busiest hours has no weight. It is extra information that lets the agent explain when the pressure rises.
Why: The assignment asks for a ranking by defined logic, and minutes alone do not rank airports. The three signs get about a third each, which is easy to explain. NAS delay gets the least, because part of it can arise at another airport. It is related to excess taxi time but is not the same (correlation 0.64), so it adds information. BTS counts a flight as late from 15 minutes, so the scale uses a known limit. The score is also different from the saturation score (correlation 0.41), so the two can be used side by side.
Rejected: 80% taxi and 20% NAS delay, the developer's first idea. NAS delay then had almost no effect, and San Francisco, which has the highest NAS delay of all the large airports, fell from 3rd to 5th place. 60% and 40%, Claude's first proposal, because the developer wanted less weight on the less certain measure. A scale set by the busiest airports, because several of them reached 100 and could not be told apart.
Limitation: The weights are business assumptions. Among the 105 airports with at least one million departing passengers, the same seven are at the top with 60/40 and 70/30, in a slightly different order, but airports in the middle can move up to 20 places. The score is good for finding airports under pressure, not for small differences between similar ones. The limits of D-019 apply here too.
Revisit if: The agent works and the weights of all the scores are reviewed.

## D-021 · Measure passenger growth against the year before

Date: 2026-12-28
Decision: Passenger growth compares the total departing passengers of the latest 12 months (October 2025 to September 2026) with the total of the 12 months before them, for each airport. The change in seats and in flights is returned next to it. Growth is a separate measure, not a part of the saturation score. The change in passengers also becomes a score from 0 to 100: no change is 50 points, and every percent adds or takes away 2 points. Growth of 25% or more is 100, and a decline of 25% or more is 0. The percentage is returned next to the score, and the scale is in `businessConfig`.
Why: Saturation shows how full the flights are today, but not whether the number of passengers is rising. An airport that added seats and filled them keeps the same occupancy although it grew. Comparing a full year with a full year removes the effect of the seasons. The overall score needs every measure on the same scale. With 25%, only small airports reach 100, while the 105 airports with at least one million departing passengers are spread between 20 and 67 points.
Rejected: Comparing each month with the month before it, because it measures the seasons: San Francisco had 2.48 million departing passengers in July 2026 and 1.78 million in February. Growth inside the saturation score, because one number would hide the difference between a full airport that grows and a full airport that does not. A scale that starts at 0 points for no change, because 61 of the 105 large airports declined and would all get 0. A limit of 15%, because 50 small airports would get 100. A limit of 50%, because all the large airports would be between 35 and 59 points. Comparing the occupancy (passengers divided by seats) with the same month a year earlier (checked on 2026-12-30), because it shows whether the planes are fuller, and not whether more people use the airport. Oakland lost 14.8% of its passengers, but its occupancy rose, because the airlines cut even more seats. The occupancy is also already in the saturation score.
Limitation: Growth counts passengers who flew, not people who wanted to fly. A weak earlier year looks like growth: Asheville grew by 8.6%, but about 70% of the added passengers come from October alone, because October 2024 was very low, just after Hurricane Helene. An airline that disappears from the data lowers the numbers: Spirit Airlines carried 34 million passengers in the earlier year and does not appear after May 2026. An airport without passengers in the earlier year has no percentage and no score. The limit of 25% is our choice, and growth above it does not add points: 35% and 78% both get 100.
Revisit if: The agent works and the weights of all the scores are reviewed.

## D-022 · Combine the three scores into one overall score

Date: 2026-12-28
Decision: The overall score of an airport, from 0 to 100, is a weighted average of its three scores.

| Score | Weight | Real influence on the ranking | What it shows |
| --- | --- | --- | --- |
| Saturation (D-017) | 60% | 43% | How full the flights are |
| Operational pressure (D-020) | 25% | 43% | How many minutes aircraft lose at the airport |
| Passenger growth (D-021) | 15% | 15% | Whether the number of passengers is rising |

The score does not depend on the size of the airport. It compares each airport with its own seats, taxi times and earlier year.
Why: The assignment asks for a ranking by defined logic. Expansion makes the most sense where the flights are full and the airport itself is under pressure, so these two should matter equally. The saturation scores of the 105 airports with at least one million departing passengers are close together, from 51 to 69, while operational pressure is spread from 15 to 76. With equal weights, saturation would hardly change the ranking. The real influence is the share of each score in the differences between the overall scores of these airports. Growth gets the least, because it compares only two years and a single event can change it.
Rejected: 40% saturation, 40% pressure and 20% growth, because pressure then decides 64% of the differences and saturation only 20%. Stretching the saturation scale instead, by starting occupancy at 60%, by a bonus above 90%, or by giving full intensity from 90% or 95%. These add complexity, and the order of the airports by saturation hardly changes.
Limitation: The weights are business assumptions. Chicago O'Hare is first in all eight weight sets we tested and San Francisco is third in seven of them, but airports in the middle can move up to 22 places compared with the chosen weights. A high score shows a strong need compared with the size of the airport, not how many passengers would benefit: Bangor, with 0.47 million departing passengers, scores 56.7, and Boston, with 21 million, scores 54.9. The number of passengers should be shown next to the score. The score does not include costs or income, so it does not prove that an investment is profitable.
Revisit if: The agent works and we see whether its answers make sense.

## D-023 · Start with Claude models, and keep the agent ready for other providers

Date: 2026-12-29
Decision: The first version works only with the models of Anthropic, through its official library. Development starts with Claude Haiku 5.5. Other providers will be added if time allows. The agent has one set of instructions and tools for all models. They are strict about the facts: every number comes from the result of an operation, and an answer always has the same parts. They leave the wording to the model, and do not rely on a feature that only one model has.
Why: One provider is the shortest way to a working agent. Haiku is the cheapest Claude model, so many test questions cost little. We do not control which model will be connected later, and an analyst should get more or less the same answer from each of them. The numbers and the ranking are calculated by the code (D-018), so for the same operation and parameters they are identical with every model.
Rejected for now: Supporting several providers from the start, through the AI SDK library of Vercel. We compared both ways in a small trial. The library needs one short file for all providers, while the official libraries need a separate loop for each one.
Limitation: Whoever runs the project needs a key from Anthropic. The wording will differ between models, and a weaker model may choose the wrong operation or explain the result less well.
Revisit if: The agent works and there is time to add a provider. Moving to the AI SDK is then the first option to consider.

## D-024 · Show a percentile next to every score

Date: 2026-12-29
Decision: Every airport in the list of candidates gets a percentile for its overall score and for each of the three scores: the percent of the ranked airports in the whole country with a lower score. The ranking still follows the overall score. The code calculates the percentiles, and the model uses them to say whether a score is high or low.
Why: The scores are close together. Half of the 229 ranked airports have an overall score between 46.9 and 52.4, so 54.9 looks average, although Boston scores higher than 88% of them. In a trial, the model called the operational pressure of Bangor (37.3) low, when it is higher than that of 84% of the airports.
Rejected: Showing percentiles instead of the scores, because they make small differences look large. Burlington and Portland (Maine) are 0.6 points apart in the overall score, but 5 apart in the percentile, 78 and 73. Stretching the scores over the whole scale, which was already rejected in D-022.
Limitation: The percentile compares an airport only with the other airports in the list, so it changes when their scores change. It does not show whether an airport needs expansion in absolute terms.
Revisit if: The model or the readers confuse the percentile with the score.

## D-025 · Show the size group of every airport, without changing the score

Date: 2026-12-29
Decision: Every airport in the list of candidates gets a size group (large, medium, small or very small), its share of all the departing passengers in the country, and its place by overall score among the ranked airports in the same group. The limits between the groups are 1%, 0.25% and 0.05%, the [limits of the FAA](https://www.faa.gov/airports/planning_capacity/categories) for large hub, medium hub, small hub and nonhub, which are set in [the law](https://www.law.cornell.edu/uscode/text/49/47102). The score and the ranking do not change. The model must say that the scale of the expansion is different when it compares airports from different groups.
Why: The score shows how strong the need for expansion is, not how large the expansion would be. Bangor ranks above Boston, but Boston has about 45 times more passengers. The place inside the group compares each airport with airports of a similar size: Boston is 7 of 30 large airports, and Bangor is 4 of 84 very small ones.
Rejected: Adding the size to the score, because large airports would then rank higher only for being large. Choosing our own limits, when the FAA already has accepted ones. Saving the size as a column in the database: the calculation takes about 2 milliseconds, and a saved size would be out of date after a change of the period or the limits, until the next run of the ETL. Changing the weight of the passenger growth by the size of the airport (checked on 2026-12-30). With a multiplier for each size group, the first airport in New England is Bangor or Boston, depending on multipliers that have no source. With the share of all the US passengers as the multiplier, the growth has almost no influence on the ranking (24% becomes less than 1%).
Changed on 2026-12-30: The size group and the place inside it have their own columns in the table of the candidates, and the model writes them for the three leading airports. The limits of the groups are explained under the table. The backend returns them with the result, so the explanation always matches the calculation. Before, only the table of the airport details showed it. A reader of the text alone must also see it, because the growth has more influence among all the 229 ranked airports (24%) than among the 105 large ones that the weights of D-022 were chosen for (15%), so small airports that grew fast get a high rank.
Limitation: The groups are calculated from our traffic data for the latest 12 months, and the FAA uses its own count of passenger boardings for a calendar year. An airport close to a limit, such as Bangor with 0.049%, can be in another group in the official FAA list.
Revisit if: The analysts need the official FAA classification.

## D-026 · Keep the conversations in the memory of the server

Date: 2026-12-29
Decision: The server gives every new conversation an id and returns it with the answer. A follow-up question sends the id back. The server keeps all the messages of the conversation in memory, with the results of the tools, and sends them to the model before the new question. It keeps up to 100 conversations, and up to 20 questions in each one.
Why: The assignment asks for follow-up questions, and the model remembers nothing between requests. With the earlier tool results the model can answer a follow-up from the same numbers. Memory needs no other database and no changes to the prepared data.
Rejected: Saving the conversations in DuckDB, because the chat only reads from it. Sending the whole conversation from the browser, because a user could then change the earlier results. Removing the oldest messages of a long conversation, because the newest Claude models can reject a conversation that was changed.
Limitation: The conversations are lost when the server stops, and the user must start a new one. Every question sends the whole conversation again, so a long conversation costs more.
Revisit if: The conversations must survive a restart, or several servers run together.

## D-027 · Answer questions about congestion with operational pressure only

Date: 2026-12-29
Decision: A second tool returns the detailed numbers of the airports that a question names: operational pressure with the lost minutes and the busiest hours, passenger growth in percent, and saturation. A question about congestion is answered only by the operational pressure. Saturation, passenger growth and the overall score are not used for it.
Why: Congestion means that the airport is busy, and operational pressure measures it directly, in lost minutes. Saturation shows how full the planes are. The two are only weakly related: the correlation is 0.15 over the 229 ranked airports, and 0.29 over the 30 large ones. Reagan National in Washington (DCA) has more pressure than 96% of the airports, but its saturation is higher than only 21% of them. In a trial, the model compared LAX and SNA by the overall score, which also includes growth, and could not see that the taxi delays at LAX rise by 43% in its busiest hours, and at SNA by 12%.
Rejected: One congestion score that combines pressure and saturation, the developer's first idea. It would hide which of the two is high, and they need different solutions: more seats, or more room at the airport.
Limitation: Operational pressure covers only domestic flights of the large airlines, which are 77% of the scheduled departures in Los Angeles and 96% in Santa Ana (August 2026, D-015). The number of passengers is monthly, so it cannot show how full the airport is at a given hour.
Revisit if: Hourly passenger data becomes available.

## D-028 · Round the numbers once, after the ranking

Date: 2026-12-29
Decision: The scores and the ranking are calculated with the full numbers. Each service then rounds its whole result to two decimal digits, in one function, before the model or the user sees it. A number below 1 keeps three digits. The model must not round.
Why: The same question must always show the same numbers, so the rounding is done by the code and not by the model. Rounding after the ranking changes nothing in the order.
Rejected: Rounding each score to two digits before combining them. In a trial, 13 of the 229 ranked airports moved, by up to 3 places, and several airports got the same score. Asking the model to round, because it could round differently in every answer.
Limitation: Combining the rounded scores by hand can give a result that differs from the overall score by about 0.01.

## D-029 · Divide the flights by distance, and show cargo separately

Date: 2026-12-29
Decision: One tool divides the flights out of an airport into short (up to 1,500 km), medium (up to 4,000 km) and long (above 4,000 km). The question can ask for other limits. The answer gives first the percent of all the departing flights, and next to it the percent of scheduled passenger flights and of cargo flights. The percent counts flights, not rows or passengers.
Why: The limits come from a known international aviation body. IATA, the International Air Transport Association, uses them in its [report about the United States](https://www.iata.org/en/iata-repository/publications/economic-reports/regional-air-connectivity-in-the-united-states/) (note 3). EUROCONTROL also calls flights of more than 4,000 km long-haul. The assignment asks about the flights out of Anchorage, without limiting them to passenger flights. The two numbers are very different there, because Anchorage is a large cargo stop: about 41% of all the flights are long, and about 10% of the scheduled passenger flights.
Rejected: A tool only for long-haul flights, Claude's first version, because it fits only the example question of the assignment. A tool for each distance, because all of them would repeat the same calculation. A limit of 2,500 miles, because it is our own choice. EUROCONTROL as the source, because it deals with flights in Europe. The limits of the US Environmental Protection Agency (300 and 2,300 miles), because they are meant for calculating emissions. We found no definition by the FAA. Adding the result to the tool of D-027, because that tool already returns many numbers.
Limitation: IATA has a separate group for flights under 500 km, and we count them as short. There is no single definition of these distances, and the limits change the result. Above 3,000 miles there are about 29% of all the flights out of Anchorage, and 3% of the scheduled passenger flights. The distance is between the two airports, not the route that was flown.
Revisit if: The analysts use other limits.

## D-030 · Load the runway closures from a file that is written by hand

Date: 2026-12-29
Decision: Runway closures are kept in a small CSV file in git, one row per closure with its dates, the impact that the FAA expects, and the link and page of the source. The ETL loads and checks it like any other source, into the table `faa_runway_closures`. A closure is in the file when the runway is closed day and night, the dates are clear, and the FAA expects it to reduce the capacity. Closures planned for 2027 are included too. They do not explain the delays in the data, but they show a limit that is coming.
Why: A closure can explain a large part of the delays, and it is temporary. In San Francisco the average arrival delay caused by the aviation system was 7.3 minutes until March 2026, and 14.7 minutes from April, when two runways closed for about six months. Without this fact, the delays look like a permanent problem.
Rejected: Writing the closures in the code, because data should be updated without changing code. Reading the FAA reports automatically, because they are only PDF files, and in the extracted text the dates of one project appear next to another project. Limits on the number of flights (such as 72 per hour in Newark), because a limit alone does not show how many more flights the airlines wanted.
Limitation: The file is updated by hand, from the FAA reports of January, July and October 2026, which cover about 30 large airports. An airport without a row may still have had a closure. Part of the dates were still a plan when the report was published. Closures without clear dates, such as in Dallas/Fort Worth, Washington Dulles and Denver in 2027, are left out. A closure at the same time as a delay does not prove that it caused the delay.
Revisit if: The FAA publishes the closures as structured data, or the analysis moves to other months.

## D-031 · Answer questions about unmet demand with separate signs, without a number of lost flights

Date: 2026-12-29
Decision: One tool returns the signs of unmet demand for any airport. The question can have three meanings, and the answer covers all of them. Flights: cancellations caused by the aviation system, and separately the operational pressure. Airlines: the answer says that there is no public data. Passengers: the percent of flights on routes that were at least 90% full in that month. Each number is shown next to the average of the whole country, and with its percentile among the ranked airports. The answer says first how much, and then why. The code decides which signs are above the national average, and whether the delays were longer on the closure days. The model puts these conclusions into words. Runway closures are shown with the delay on the closure days and on the other days. The signs are not combined into a score.
Why: No source measures demand that was not met, and the wording of the question is open. The average occupancy hides the full routes: it is 81.6% in San Francisco, but 11.4% of the flights were on routes that were nearly full, against 6.6% in the whole country. The percentile makes the answer easier to read: that share is higher than in 86% of the ranked airports. The delay in San Francisco was above the average of the whole country also on the days without a closure. When the model decided what the numbers mean, some of its sentences were not accurate.
Rejected: Writing the whole answer in the code, because then the model only copies it, and the text is hard to maintain. The average occupancy alone. All the cancellations together, because a technical problem says nothing about the airport. Adding the numbers to the tool of D-027, because a separate tool is easier to follow.
Changed on 2026-12-30: Two conclusions were removed. The first is the clearest sign. It followed a fixed order (cancellations, delays, nearly full flights), so cancellations just above the average came before a sign that was much farther from it. This happened in 27 of the 229 ranked airports, also in Chicago O'Hare: its cancellations are 1.63 times the average and its delays 2.35 times. Choosing the sign that is farthest from the average was rejected, because in 23 of the 27 it would be the nearly full flights, which depend on a limit that we chose. The second is that a closure added delays, and that the airport is close to its limit also without it. The answer now says only that the delays were longer on the closure days, and that the season and the weather can also be a reason. In San Francisco the season alone probably does not explain it: on the same dates the delay in the rest of the country rose only from 3.26 to 3.59 minutes. This was not checked for the other airports.
Limitation: There is no data on how full a single flight was, only a route in a month. The limit of 90% is our own choice. Cancellations and delays cover only the domestic flights of the large airlines. The cause "aviation system" also includes weather that is not extreme. The fares of D-016 are not part of the tool yet.
Revisit if: Data becomes available on single flights, or on requests of airlines that were refused.

## D-032 · Show the answer as short text, with a table of the exact numbers under it

Date: 2026-12-30
Decision: The chat page is a separate React application, built with Vite and TypeScript, that only calls `POST /api/chat`. Under each answer that used data, the page shows a table with the numbers that the backend calculated. The text of the model gives the conclusion, up to three reasons, and the scope and limits, and does not repeat the table. This also replaces the "how much" part of the answer in D-031. The page has its own types, only for the fields it shows.
Why: The answers were long, because every number was written inside a sentence. The numbers in the table come straight from the calculation, so the model cannot change them, and it is clear on the screen what is calculated and what is explained.
Rejected: Shortening the text without a table, because information would be lost. Importing the types from the backend, because the page would depend on its internal files and could not be built without it. A shared package for the types, because it is too much for a project of this size.
Limitation: When a field is renamed in the backend, the types of the page must be updated by hand. The labels of the tables are in English, also when the question is in Hebrew.
Revisit if: Another client uses the API, or the results of the tools change often.

## D-033 · Save the metrics in tables after the ETL

Date: 2026-12-30
Decision: The saturation, the operational pressure, the passenger growth and the overall scores of all the airports are saved in four tables: `airport_saturation`, `airport_operational_pressure`, `airport_passenger_growth` and `airport_overall_scores`. Each table holds the score, the numbers behind it and the period, without rounding. The folder `analytics/materialization/` runs the existing calculations and saves their results, so there is still one version of each formula. `npm run metrics` does this from the clean tables that already exist. `npm run etl` and `npm run etl:skip-download` run it when the ETL succeeds. They are connected only in `package.json`, so the code of the ETL does not know the metrics. The services `findExpansionCandidates` and `findAirportDetails` read the saved metrics and do not calculate them for a question. `findUnmetDemand` gets them through these two services. The services still calculate the rank, the percentiles and the size groups. This replaces the part of D-017 that rejected saved scores.
Why: The ETL prepares the data, and `analytics/` owns the business logic and its results. When D-017 was written there was only the saturation, which takes less than a tenth of a second. The operational pressure takes about 0.7 seconds, and the details of an airport calculated it more than once. Reading the tables shortened the list of candidates from about 0.54 seconds to 0.01, the details of two airports from 1.09 to 0.02, and the unmet demand of two airports from 1.77 to 0.16, with the same results. After a weight changes, the metrics can be built again in a few seconds, without loading the data again.
Rejected: Keeping the calculation inside the ETL, because the business logic would be in two places. Calling the metrics from the code of the ETL, the first version, because the ETL would depend on `analytics/`, although its job ends when the clean tables are ready. Calculating the metrics again in SQL for the tables, because every formula would have two versions. Saving the rank and the percentiles, because they depend on the list of airports that is compared, and the services calculate them. Calculating the metrics during a question when a table is missing, because it would hide that `npm run metrics` did not run.
Data rules: The four tables are replaced together. If one fails, all four stay as they were. A missing number is empty and not zero. An airport without on-time flights has no row in `airport_operational_pressure`, and `missing_data` in `airport_overall_scores` holds the reason. When a table is missing or empty, the question fails with an error that says to run `npm run metrics`. The period in the answer comes from the table and not from `businessConfig`, so it is always the period of the scores.
Limitation: After a change in `businessConfig`, the tables are out of date until `npm run metrics` runs, and nothing warns about it. If the metrics fail after the ETL, the clean tables are new and the metrics are from the run before, until `npm run metrics` succeeds. The server must be stopped while the tables are written, because DuckDB does not let one program write to a file that another program has open.
Revisit if: An answer is given from tables that are out of date, or the metrics must be updated while the server runs.

## D-034 · Reach the database only through the ETL and the repositories, in the same groups as the metrics

Date: 2026-12-30
Decision: Only two parts of the backend talk to the database: the ETL, which builds the raw and the clean tables, and the repositories in `database/`. The metrics are divided into three groups, by the question they answer, with the same names in `analytics/metrics/` and in `database/metrics/`:

| Group | What it answers | Access to the database |
| --- | --- | --- |
| `airportOverallScore` | Where expansion is needed the most. Holds the saturation, the operational pressure and the passenger growth | Reads the clean tables to calculate, saves the results in four tables, and reads the saved results |
| `flightDistance` | How the flights of an airport are divided by distance | Reads a clean table, and calculates for every question |
| `unmetDemand` | Signs of demand that was not met | Reads clean tables, and calculates for every question |

In `airportOverallScore`, each kind of access has its own place: `readCleanData/`, `writeMetricTables/` and `readMetricTables/`. The last two have one file for each table. Files that serve several groups sit directly in `metrics/` or in `database/`. The months, the weights and the limits stay in `businessConfig`, and the metrics pass them to the repositories. This replaces the rule in D-018 that let `metrics/` read the database.
Why: One place holds every access to the database. The three metrics that make up the overall score are clearly apart from the two that answer separate questions, and the same names in both folders show which queries belong to which calculation. Only the overall score is calculated in advance. The distances depend on limits that a question can change, and each calculation that only the unmet demand uses takes less than a tenth of a second.
Rejected: A repository for each clean table, the first version, because each one mixed queries of different groups. All the metrics side by side in one folder, because it hides which of them are parts of the score.
Limitation: A part of the calculation is inside the queries, such as the excess taxi time, because DuckDB does it over millions of rows. The unmet demand still uses two calculations of the overall score, the occupancy of the routes and the NAS delay, so that each formula has one version. The repositories of the saved tables use the result types of the metrics.
Revisit if: A repository only passes calls on, or a new question does not fit the three groups.

## D-035 · Calculate the metrics on every start of the server

Date: 2026-12-30
Decision: Every time the server starts, it calculates all the metrics from the clean tables and saves them in the four tables of D-033, before it accepts questions. The questions still only read the saved tables. `npm run metrics` stays, and the ETL commands still run it. This replaces the limitation in D-033 about tables that are out of date.
Why: The model explains the weights that are in `businessConfig`, but the scores come from the saved tables. After a weight changed without `npm run metrics`, the agent explained new weights next to old scores, and nothing warned about it. Now the scores always match the settings, the formulas and the clean data. It adds about 3 seconds to the start.
Rejected: Saving the settings in the database, comparing them on start, and then stopping the server, writing a warning or calculating again only after a change. It needs another table, and it does not notice a change in the code of a formula, or new data when the metrics failed after the ETL. Adding `npm run metrics` to the `npm run dev` command, because `tsx watch` starts the server again after every saved file without running the whole command.
Limitation: In development, every saved code file starts the server again, so it also takes about 3 seconds longer. The server writes to the database file when it starts, so it cannot start while another program has the file open, such as a second server. A failure in the calculation stops the start.
Revisit if: The calculation becomes much longer, or several servers must use the same database file. Then calculate again only after a change in the settings, the formulas or the data.

## D-036 · Write a log of every question to the terminal

Date: 2026-12-30
Decision: For every question the server prints one line for each reply of the model (the step, why it stopped, the time and the tokens), one line for each tool (its input, the time, and the reason when the input was wrong), and one line for the end, with the whole time or the full error. Every line starts with the first eight characters of the conversation id. All the lines are written in `agent/questionLog.ts`. The response to the client does not change.
Why: A question that was answered left nothing in the log, an error did not say which conversation it belongs to, and a wrong input that the model corrected was not visible at all. Now it is possible to see why an answer was slow, expensive or wrong. The id separates conversations that run together.
Rejected: A logging library, OpenTelemetry, a dashboard, or saving the log in the database, because one server in a prototype does not need them. Returning the tokens and the times to the client, because only the developer needs them.
Limitation: The log is lost when the terminal closes. The text of the question and of the answer is not written, to keep it private, so the log alone does not show what was asked. Requests that are rejected before the agent, such as an empty message, are not in the log.
Revisit if: The server runs in production, or the use of tokens must be followed over time.

## D-037 · Use Claude Opus 5.6 by default, after comparing it with Haiku 5.5

Date: 2026-12-30
Decision: The default model in `agent/claudeConfig.ts` is Claude Opus 5.6. `CLAUDE_MODEL` in the `.env` file still chooses another model, and Haiku 5.5 stays the cheap option for development. This replaces the choice of Haiku in D-023. The rest of D-023 stays.

The comparison is done by `npm run evaluate`, in `backend/evaluation/`. It asks the real model the questions of the assignment, a follow-up, a question that needs several operations, a question in Hebrew, a question on another subject, a question about Texas and a question about Honolulu, each one twice. The code checks the chosen operation, the airports or the states it received, and that every number in the answer appears in the results. The explanation is judged by reading the answers. After the first comparison the instructions and some results of the operations were changed, so the comparison ran again with the new version. These are its results, and the full answers are in `backend/evaluation/reports/`:

| Measure | Haiku 5.5 | Opus 5.6 |
| --- | --- | --- |
| Correct operation and places | 20 of 20 | 20 of 20 |
| Answers with a number that is not in the results | 2 | 0 |
| Answers with a wrong fact | 3 | 0 |
| Average time for an answer | 6.1 seconds | 5.8 seconds |
| Cost of 100 questions, about | $0.2 | $6 |

The numbers that are not in the results are differences between scores, which Haiku calculated correctly although the instructions do not allow it. The three wrong facts are also from Haiku: it wrote that Elmira is fourth in the US, when it is 44th. It wrote that cargo is 68.39% of the long flights out of Anchorage, when 68.39% of the cargo flights are long. It also wrote that the limit of 2,000 miles was its own choice, when it was in the question.
Why: The answers support investment decisions, so a wrong explanation costs more than about 6 cents for a question. Both models choose the operations well and take about the same time. The difference is in the explanation, as the wrong facts above show.
Rejected: Haiku as the default, because of these mistakes. Adding a rule to the instructions for every mistake, because the mistakes that were left differ from each other, and the instructions had already become a collection of patches once. A model that judges the answers automatically, because reading 40 answers is faster than building a judge and checking it.
Limitation: 20 answers for each model are a small sample, so the comparison shows a direction and not an exact rate. The answers were read and judged by Claude Opus 5.6, which is one of the two models. The code does not find a real number that was given to the wrong airport, a wrong conclusion from correct numbers, a decline that is written as growth, or a wrong distance limit in the input. The list of candidates holds 10 airports by default, because all the 229 ranked airports would make the result about 17 times longer, and a longer list makes it easier for the model to give a number to the wrong airport. The result also holds `rankedAirportCount`, the number of all the ranked airports in the searched places. In the first comparison it was missing, and Opus wrote as if the 10 airports were all the airports of Texas. Now it wrote "the 10 strongest of 16". The page also shows this count under the table, only when the list was cut.
Revisit if: The instructions, the operations or the model change, or the cost becomes important because there are many questions. Then run the evaluation again.
