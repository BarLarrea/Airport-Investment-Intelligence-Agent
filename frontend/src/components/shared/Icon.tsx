// The icons of the page. They take the color and the text size of the place they are in.

const paths = {
    arrowUp: "M12 19V5M6 11l6-6 6 6",
    arrowUpRight: "M7 17 17 7M8 7h9v9",
    plus: "M12 5v14M5 12h14",
    retry: "M19 12a7 7 0 1 1-2.2-5.1M19 4v4h-4"
};

interface IconProps {
    name: keyof typeof paths;
}

export function Icon({ name }: IconProps) {
    return (
        <svg
            width="1.125em"
            height="1.125em"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d={paths[name]} />
        </svg>
    );
}
