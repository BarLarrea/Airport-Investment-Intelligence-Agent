/** A question that the user can send with one click. */
export interface ExampleQuestion {
    topic: string;
    text: string;
}

/** One question for each kind of analysis that the agent can do. */
export const exampleQuestions: ExampleQuestion[] = [
    {
        topic: "Expansion",
        text: "Which airports in New England are strong candidates for terminal expansion?"
    },
    {
        topic: "Congestion",
        text: "Compare LA and Santa Ana airport congestion levels."
    },
    {
        topic: "Distances",
        text: "What is the percentage of long haul flights out of Anchorage airport?"
    },
    {
        topic: "Unmet demand",
        text: "What is the unmet flight demand in SFO airport and why?"
    }
];
