// The states and regions the model may ask for. The model understands what the user
// wrote, and these lists decide what is allowed.

/** The state and territory codes that appear in the FAA airport list. */
export const stateCodes = [
    "AK", "AL", "AR", "AS", "AZ", "CA", "CO", "CT", "DC", "DE", "FL", "GA",
    "GU", "HI", "IA", "ID", "IL", "IN", "KS", "KY", "LA", "MA", "MD", "ME",
    "MI", "MN", "MO", "MP", "MS", "MT", "NC", "ND", "NE", "NH", "NJ", "NM",
    "NV", "NY", "OH", "OK", "OR", "PA", "PR", "QM", "RI", "SC", "SD", "TN",
    "TX", "UT", "VA", "VI", "VT", "WA", "WI", "WV", "WY"
] as const;

export type StateCode = (typeof stateCodes)[number];

/** The states of each region, so that every model gets the same ones. */
export const statesByRegion = {
    "New England": ["CT", "MA", "ME", "NH", "RI", "VT"]
} as const satisfies Record<string, readonly StateCode[]>;

export type Region = keyof typeof statesByRegion;
