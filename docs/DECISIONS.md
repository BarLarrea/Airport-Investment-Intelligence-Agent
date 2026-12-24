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
