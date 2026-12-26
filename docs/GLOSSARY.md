# Glossary

Terms used in this project, grouped by topic. Each term gives a definition, where it appears in the project, and why we use it. A term is added when the project starts to use it.

## Aviation and data sources

### FAA

- **Definition:** The Federal Aviation Administration, the US government agency that regulates civil aviation and keeps the official records of US airports.
- **Where:** `backend/src/config/sources/faaAirportsConfig.ts` holds the URL of the FAA airport data, and the filter and columns we request from it.
- **Why:** FAA is the authoritative source for which airports exist, what they are called, where they are and how they are certified.

### NTAD

- **Definition:** The National Transportation Atlas Database, a set of public geographic datasets published by the US Department of Transportation (Bureau of Transportation Statistics). Its Aviation Facilities dataset is built from FAA records and refreshed every 28 days.
- **Where:** The layer URL in `backend/src/config/sources/faaAirportsConfig.ts` points to the NTAD Aviation Facilities layer.
- **Why:** It publishes the FAA airport records through a public REST API with no key (decision D-003).

### ArcGIS

- **Definition:** A platform by Esri for publishing geographic data. Each dataset is published as a **layer**: a table of records, each with a location. Every layer has the same REST API.
- **Where:** The NTAD Aviation Facilities layer is an ArcGIS layer. Its URL is in `backend/src/config/sources/faaAirportsConfig.ts`.
- **Why:** The FAA airport data is published on ArcGIS, so its API is how we read the data.

### ArcGIS query parameters

- **Definition:** Parameters of the layer's `/query` endpoint:
  - `where`: an SQL-like filter on rows, for example `FAR_139_TYPE_CODE <> ''`.
  - `outFields`: the comma-separated columns to return.
  - `returnGeometry`: whether to return map shapes. We use `false`, since coordinates also come as ordinary columns.
  - `f`: the response format. We use `json`.
  - `exceededTransferLimit`: a flag in the response. It means more rows matched than were returned, because one request returns at most 2,000 rows on this layer.
- **Where:** The filter and columns are in `backend/src/config/sources/faaAirportsConfig.ts`.
- **Why:** The API filters and selects columns on the server, so one small request returns exactly the 520 airports we need (decision D-004).

### Part 139 certificate

- **Definition:** An FAA certificate under 14 CFR Part 139 (FAR: Federal Aviation Regulations), required for airports that serve commercial passenger flights. Its type is stored in `FAR_139_TYPE_CODE` as two parts, for example `I C`.
  - The Roman numeral is the airport class, which says what flights the airport serves:
    - Class I: scheduled flights with large aircraft (more than 30 seats), and any other operations.
    - Class II: scheduled flights with small aircraft (10 to 30 seats), and unscheduled flights with large aircraft.
    - Class III: scheduled flights with small aircraft only.
    - Class IV: unscheduled (charter) flights with large aircraft only.
  - The letter is the ARFF index (aircraft rescue and firefighting). It sets the firefighting equipment the airport must keep. It is based on the length of the largest aircraft with an average of at least five daily departures:
    - A: under 90 ft (27 m), for example small regional jets.
    - B: 90 to 126 ft (38 m), for example the Airbus A320.
    - C: 126 to 159 ft (48 m), for example the Boeing 737-800.
    - D: 159 to 200 ft (61 m), for example the Boeing 767.
    - E: 200 ft (61 m) and longer, long-haul wide-body aircraft such as the Boeing 777.
  - In the data pulled on 2026-12-23, the most common types are `I B` (172 airports) and `I A` (102). 27 airports are `I E`, including LAX, SFO, BOS and ANC. 79 airports are Class IV.
- **Where:** The filter in `backend/src/config/sources/faaAirportsConfig.ts` keeps only airports that have this certificate. `FAR_139_TYPE_CODE` is one of the requested columns.
- **Why:** It separates commercial airports (520) from the 19,451 facilities in the dataset, most of which are private airfields, heliports and seaplane bases. Before passenger data is available, the class and letter give a first indication of an airport's size and of the aircraft it serves, for example long-haul service at Anchorage.

### Airport identifiers

- **Definition:** An airport has several codes, each assigned by a different body:
  - `SITE_NO`: the FAA site number, a permanent unique key for each facility, for example `01818.` for LAX.
  - `ARPT_ID`: the FAA location identifier, usually 3 characters, for example `LAX`.
  - `ICAO_ID`: the 4-letter international code, for example `KLAX`. Alaska and Hawaii codes start with `P`, for example `PANC`.
  - IATA code: the 3-letter code used by airlines and in airline statistics. For commercial airports it usually matches `ARPT_ID`, but not always. Grand Canyon West is `1G4` at FAA and `GCW` at IATA.
- **Where:** All three FAA codes are columns in `backend/src/config/sources/faaAirportsConfig.ts`.
- **Why:** `SITE_NO` joins to other FAA layers. `ARPT_ID` is the planned key for joining to airline flight data. `ICAO_ID` helps recognize an airport when a user types that code.

### Public or private use

- **Definition:** `FACILITY_USE_CODE` says whether an airport is open to all pilots (`PU`, public use) or only to pilots the owner allows (`PR`, private use). This is separate from commercial certification.
- **Where:** A column in `backend/src/config/sources/faaAirportsConfig.ts`.
- **Why:** Two of the 520 commercial airports are private-use, Red Dog (DGG, AK) and Kapalua (JHM, HI). They stay in the data, and the ranking stage decides whether they are investment candidates (decision D-006).
