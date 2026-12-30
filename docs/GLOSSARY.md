# Glossary

Terms used in this project, grouped by topic. Each term gives a definition, where it appears in the project, and why we use it. A term is added when the project starts to use it.

## Aviation and data sources

### FAA

- **Definition:** The Federal Aviation Administration, the US government agency that regulates civil aviation and keeps the official records of US airports.
- **Where:** `backend/src/etl/config/faaAirportsConfig.ts` holds the URL of the FAA airport data, and the filter and columns we request from it.
- **Why:** FAA is the authoritative source for which airports exist, what they are called, where they are and how they are certified.

### NTAD

- **Definition:** The National Transportation Atlas Database, a set of public geographic datasets published by the US Department of Transportation (Bureau of Transportation Statistics). Its Aviation Facilities dataset is built from FAA records and refreshed every 28 days.
- **Where:** The layer URL in `backend/src/etl/config/faaAirportsConfig.ts` points to the NTAD Aviation Facilities layer.
- **Why:** It publishes the FAA airport records through a public REST API with no key (decision D-003).

### ArcGIS

- **Definition:** A platform by Esri for publishing geographic data. Each dataset is published as a **layer**: a table of records, each with a location. Every layer has the same REST API.
- **Where:** The NTAD Aviation Facilities layer is an ArcGIS layer. Its URL is in `backend/src/etl/config/faaAirportsConfig.ts`.
- **Why:** The FAA airport data is published on ArcGIS, so its API is how we read the data.

### ArcGIS query parameters

- **Definition:** Parameters of the layer's `/query` endpoint:
  - `where`: an SQL-like filter on rows, for example `FAR_139_TYPE_CODE <> ''`.
  - `outFields`: the comma-separated columns to return.
  - `returnGeometry`: whether to return map shapes. We use `false`, since coordinates also come as ordinary columns.
  - `f`: the response format. We use `json`.
  - `exceededTransferLimit`: a flag in the response. It means more rows matched than were returned, because one request returns at most 2,000 rows on this layer.
- **Where:** The filter and columns are in `backend/src/etl/config/faaAirportsConfig.ts`.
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
- **Where:** The filter in `backend/src/etl/config/faaAirportsConfig.ts` keeps only airports that have this certificate. `FAR_139_TYPE_CODE` is one of the requested columns.
- **Why:** It separates commercial airports (520) from the 19,451 facilities in the dataset, most of which are private airfields, heliports and seaplane bases. Before passenger data is available, the class and letter give a first indication of an airport's size and of the aircraft it serves, for example long-haul service at Anchorage.

### Airport identifiers

- **Definition:** An airport has several codes, each assigned by a different body:
  - `SITE_NO`: the FAA site number, a permanent unique key for each facility, for example `01818.` for LAX.
  - `ARPT_ID`: the FAA location identifier, usually 3 characters, for example `LAX`.
  - `ICAO_ID`: the 4-letter international code, for example `KLAX`. Alaska and Hawaii codes start with `P`, for example `PANC`.
  - IATA code: the 3-letter code used by airlines and in airline statistics. For commercial airports it usually matches `ARPT_ID`, but not always. Grand Canyon West is `1G4` at FAA and `GCW` at IATA.
- **Where:** All three FAA codes are columns in `backend/src/etl/config/faaAirportsConfig.ts`.
- **Why:** `SITE_NO` joins to other FAA layers. `ARPT_ID` is the planned key for joining to airline flight data. `ICAO_ID` helps recognize an airport when a user types that code.

### Public or private use

- **Definition:** `FACILITY_USE_CODE` says whether an airport is open to all pilots (`PU`, public use) or only to pilots the owner allows (`PR`, private use). This is separate from commercial certification.
- **Where:** A column in `backend/src/etl/config/faaAirportsConfig.ts`.
- **Why:** Two of the 520 commercial airports are private-use, Red Dog (DGG, AK) and Kapalua (JHM, HI). They stay in the data, and the ranking stage decides whether they are investment candidates (decision D-006).

### BTS

- **Definition:** The Bureau of Transportation Statistics, the statistics agency of the US Department of Transportation (DOT). It collects the reports that airlines must send about their flights.
- **Where:** `backend/src/etl/config/t100Config.ts`, `onTimeConfig.ts` and `btsAirportsConfig.ts`.
- **Why:** It is our source for passengers, seats, distances and delays.

### T-100

- **Definition:** A BTS table in which every airline reports, for each route and month, its flights, seats, passengers and the distance. We use the **segment** version: one row describes a single flight stage from one airport to the next, not the whole trip of a passenger.
- **Where:** `backend/src/etl/config/t100Config.ts`, and the table `bts_route_traffic`.
- **Why:** A connecting passenger also uses the airport, so stages fit a question about capacity (decision D-009).

### Service class

- **Definition:** The kind of flight in T-100. `F` is scheduled passenger flights, `L` is passenger flights that are not scheduled (charter), `G` is scheduled cargo flights and `P` is cargo flights that are not scheduled.
- **Where:** The column `service_class` in `bts_route_traffic`.
- **Why:** The scores use only class `F`. The division of flights by distance also shows cargo, because in Anchorage more than half of the departing flights carry cargo.

### On-time data

- **Definition:** A BTS table with one row for each flight: the planned and actual times, the taxi times, the delays and their causes. It covers flights inside the US by the large US airlines.
- **Where:** `backend/src/etl/config/onTimeConfig.ts`, and the table `bts_flights`.
- **Why:** Numbers of flights alone do not show congestion. This data shows how many minutes aircraft lose (decision D-015).

### IATA

- **Definition:** The International Air Transport Association, the trade association of the world's airlines. It sets industry standards, such as the 3-letter airport codes, and publishes analyses of air traffic. It is not a government agency.
- **Where:** The limits in `flightDistance`, in `backend/src/config/businessConfig.ts`.
- **Why:** There is no single definition of a long-haul flight, and we found none by the FAA. IATA divides flights by distance in its [report about the United States](https://www.iata.org/en/iata-repository/publications/economic-reports/regional-air-connectivity-in-the-united-states/), in note 3 at the bottom of the page, so we do not have to choose our own limits (decision D-029).

## Flights and airports

### Short, medium and long-haul flights

- **Definition:** Groups of flights by distance. In this project a short flight is up to 1,500 km (932.1 miles), a medium flight is up to 4,000 km (2,485.5 miles), and a long flight is above that. The limits are from IATA, which also has a separate "very short" group under 500 km. We count that group as short.
- **Where:** `backend/src/analytics/metrics/flightDistance/`.
- **Why:** The assignment asks for the percentage of long-haul flights out of Anchorage. The user can ask for other limits.

### Departing passengers

- **Definition:** The passengers on the flights that leave an airport in a period. A connecting passenger is counted again at every airport where they board a flight. The FAA calls this number enplanements, or passenger boardings.
- **Where:** `passengers` in the results of the services.
- **Why:** It shows the size of an airport, which the scores do not show.

### Airport size groups (hubs)

- **Definition:** The FAA divides airports by their share of all the passenger boardings in the US: large hub (at least 1%), medium hub (0.25% to 1%), small hub (0.05% to 0.25%) and nonhub (under 0.05%). Here "hub" describes only the size. Airlines use the same word for an airport where many of their passengers connect.
- **Where:** `airportSizeGroups` in `backend/src/config/businessConfig.ts`. We call the groups large, medium, small and very small.
- **Why:** The same score means a different scale of expansion at a large airport and at a very small one (decision D-025).

### Taxiing

- **Definition:** The movement of an aircraft on the ground under its own power. **Taxi out** is from the gate until takeoff, and **taxi in** is from landing until the gate.
- **Where:** `backend/src/analytics/metrics/airportOverallScore/operationalPressure/calculateExcessTaxi.ts`.
- **Why:** Long taxi times are a sign of queues on the ground.

### Excess taxi time

- **Definition:** The minutes that a taxi takes above the baseline of the same airport. The baseline is the time when the way is nearly free: the limit of the fastest 10% of the taxi times there.
- **Where:** `backend/src/analytics/metrics/airportOverallScore/operationalPressure/calculateExcessTaxi.ts`.
- **Why:** At a large airport the way to the runway is longer, so a plain average would show size and not congestion (decision D-019).

### NAS delay

- **Definition:** Arrival delay that BTS assigns to the National Aviation System (NAS), and not to the airline. Examples are heavy traffic, air traffic control, airport operations and weather that is not extreme. Airlines report it only for flights that arrive at least 15 minutes late.
- **Where:** `backend/src/analytics/metrics/airportOverallScore/operationalPressure/calculateNasDelay.ts`.
- **Why:** It shows congestion that taxi times do not show. Delays caused by the airline are not part of it.

## Measures and scores

### Saturation

- **Definition:** A score from 0 to 100 that shows how full the departing flights are. It is based mostly on **occupancy**: passengers divided by seats, which the industry calls the load factor. Months in which the flights are nearly full add to it.
- **Where:** `backend/src/analytics/metrics/airportOverallScore/saturation/`.
- **Why:** Full flights can be a sign that demand is close to the supply of seats. It does not prove that more people want to fly (decision D-017).

### Operational pressure (congestion)

- **Definition:** A score from 0 to 100 that shows how many minutes aircraft lose at an airport: excess taxi time and NAS delay together. In this project, congestion means operational pressure.
- **Where:** `backend/src/analytics/metrics/airportOverallScore/operationalPressure/`.
- **Why:** Saturation shows how full the planes are. Operational pressure shows how busy the airport is (decisions D-020 and D-027).

### Passenger growth

- **Definition:** The change in departing passengers from the previous 12 months to the latest 12 months. As a score, 50 means no change, and a lower score means that the number of passengers fell.
- **Where:** `backend/src/analytics/metrics/airportOverallScore/passengerGrowth/`.
- **Why:** An airport can be full today and still lose passengers (decision D-021).

### Overall score

- **Definition:** The weighted average of saturation (60%), operational pressure (25%) and passenger growth (15%). It ranks the candidates for expansion.
- **Where:** `backend/src/analytics/metrics/airportOverallScore/calculateOverallScore.ts`. The weights are in `backend/src/config/businessConfig.ts`.
- **Why:** The assignment asks for a ranking by a defined logic. The weights are a business judgment, not the result of scientific research (decision D-022).

### Percentile

- **Definition:** The percent of the ranked airports with a lower score. A percentile of 88 means that the airport scored higher than 88% of them.
- **Where:** `backend/src/analytics/metrics/calculatePercentile.ts`.
- **Why:** Most of the scores are close together, so the score alone does not show whether it is high or low (decision D-024).
