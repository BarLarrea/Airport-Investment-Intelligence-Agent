// The whole page: the chat, and on a wide screen also the exact numbers next to it.
// The chat has the header, the conversation or the welcome screen, and the message box.

import styles from "./App.module.css";
import { MessageInput } from "./components/conversation/MessageInput";
import { MessageList } from "./components/conversation/MessageList";
import { Header } from "./components/header/Header";
import { NumbersPanel } from "./components/numbers/NumbersPanel";
import { WelcomeScreen } from "./components/welcome/WelcomeScreen";
import { useConversation } from "./hooks/useConversation";
import { useWideScreen } from "./hooks/useWideScreen";

export function App() {
    const conversation = useConversation();
    const isWide = useWideScreen();
    const hasStarted = conversation.messages.length > 0;
    const { openAnswer } = conversation;

    return (
        <div className={styles.page}>
            <div className={styles.chat}>
                <Header canStartOver={hasStarted} onStartOver={conversation.startOver} />

                <main className={styles.content}>
                    {!hasStarted && <WelcomeScreen onAsk={conversation.ask} />}
                    {hasStarted && <MessageList conversation={conversation} />}
                </main>

                <MessageInput isWaiting={conversation.isWaiting} onSend={conversation.ask} />
            </div>

            {isWide && openAnswer !== null && <NumbersPanel answer={openAnswer} />}
        </div>
    );
}
