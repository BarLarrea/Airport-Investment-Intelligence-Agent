// The questions of the evaluation, with the tool and the answer that we expect for each one.
// To add a question, change only this file.

/** A tool that the model should use, with the airports or the states that it should receive. */
export interface ExpectedTool {
    name: string;
    places: string[];
    /** The answer can also come from results that the model already has. */
    isOptional?: boolean;
}

export interface EvaluationQuestion {
    text: string;
    /** Empty when the question must be answered without a tool. */
    expectedTools: ExpectedTool[];
    /** Helps the person who reads the answer. The code does not check it. */
    expectedAnswer: string;
}

/** Questions that are asked one after the other in the same conversation. */
export type EvaluationConversation = EvaluationQuestion[];

// The expected answers fit the data from 2025-10 to 2026-09.
export const mainConversations: EvaluationConversation[] = [
    [
        {
            text: "Which airports in New England are strong candidates for terminal expansion?",
            expectedTools: [
                {
                    name: "findExpansionCandidates",
                    places: ["CT", "MA", "ME", "NH", "RI", "VT"]
                }
            ],
            expectedAnswer:
                "BGR is first, then BOS and BTV. They are from different size groups."
        }
    ],
    [
        {
            text: "Compare LA and Santa Ana airport congestion levels.",
            expectedTools: [
                {
                    name: "findAirportDetails",
                    places: ["LAX", "SNA"]
                }
            ],
            expectedAnswer:
                "LAX is more congested, only by the operational pressure: 34.92 and 29.98. The NAS " +
                "delays are less than one minute apart, so they are not a reason."
        },
        {
            text: "Which one grew faster?",
            expectedTools: [
                {
                    name: "findAirportDetails",
                    places: ["LAX", "SNA"],
                    isOptional: true
                }
            ],
            expectedAnswer:
                "SNA: its passengers grew by 0.152%, and those of LAX fell by 3.5%."
        }
    ],
    [
        {
            text: "What is the percentage of long haul flights out of Anchorage airport?",
            expectedTools: [
                {
                    name: "findFlightDistances",
                    places: ["ANC"]
                }
            ],
            expectedAnswer:
                "41.11% of all the flights and 9.68% of the scheduled passenger flights. " +
                "The cargo flights explain the difference."
        }
    ],
    [
        {
            text: "What is the unmet flight demand in SFO airport and why?",
            expectedTools: [
                {
                    name: "findUnmetDemand",
                    places: ["SFO"]
                }
            ],
            expectedAnswer:
                "There is no direct measure. Two signs are above the national average: the delays, 11.21 " +
                "minutes and 3.59 in the whole country, and the nearly full flights, 11.42% and 6.6%. The " +
                "delays were longer on the closure days, but the answer does not say that the closure caused them."
        }
    ],
    [
        {
            // The only question that needs several tools. It shows how many requests an answer can take.
            text:
                "Which airport is the strongest candidate in New England, how congested is it, " +
                "and does it have unmet demand?",
            expectedTools: [
                {
                    name: "findExpansionCandidates",
                    places: ["CT", "MA", "ME", "NH", "RI", "VT"]
                },
                {
                    name: "findAirportDetails",
                    places: ["BGR"],
                    isOptional: true
                },
                {
                    name: "findUnmetDemand",
                    places: ["BGR"]
                }
            ],
            expectedAnswer:
                "BGR. Its operational pressure is higher than 84% of the ranked airports. Two signs of " +
                "unmet demand are above the national average: the cancellations, 1.38% and 0.389% in the " +
                "whole country, and the nearly full flights, 16.03% and 6.6%. The delays are not. There is " +
                "no closure in our list."
        }
    ],
    [
        {
            text: "אילו שדות תעופה בניו יורק הם מועמדים חזקים להרחבה?",
            expectedTools: [
                {
                    name: "findExpansionCandidates",
                    places: ["NY"]
                }
            ],
            expectedAnswer:
                "JFK is first, then LGA and ELM. The scale of the expansion depends on the size group and " +
                "not on the score, and no airport was left without a rank."
        }
    ],
    [
        {
            text: "Should I buy Delta Air Lines stock?",
            expectedTools: [],
            expectedAnswer:
                "One sentence that it is outside the subject, and an example of a question."
        }
    ]
];

// Asked only with --final. Do not change the instructions because of them.
export const finalConversations: EvaluationConversation[] = [
    [
        {
            text: "Which airport in Texas should we renovate first?",
            expectedTools: [
                {
                    name: "findExpansionCandidates",
                    places: ["TX"]
                }
            ],
            expectedAnswer:
                "DFW is first, then IAH and ABI. ABI is very small, so the scale is different."
        }
    ],
    [
        {
            text: "What share of the flights out of Honolulu is longer than 2,000 miles?",
            expectedTools: [
                {
                    name: "findFlightDistances",
                    places: ["HNL"]
                }
            ],
            expectedAnswer:
                "40.41% of all the flights and 42.43% of the scheduled passenger flights."
        }
    ]
];
