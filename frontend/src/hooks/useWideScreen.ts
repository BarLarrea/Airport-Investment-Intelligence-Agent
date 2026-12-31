// Tells if the window is wide enough to show the numbers next to the conversation.

import { useEffect, useState } from "react";

// The same width as in the CSS files.
const wideScreen = window.matchMedia("(min-width: 1280px)");

export function useWideScreen(): boolean {
    const [isWide, setIsWide] = useState(wideScreen.matches);

    useEffect(() => {
        const update = () => setIsWide(wideScreen.matches);
        wideScreen.addEventListener("change", update);
        return () => wideScreen.removeEventListener("change", update);
    }, []);

    return isWide;
}
