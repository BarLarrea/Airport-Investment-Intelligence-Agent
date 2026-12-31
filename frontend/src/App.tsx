// The whole page: the chat, and on a wide screen also the exact numbers next to it.
// The message box is in the middle of the first screen. When the conversation starts, it moves
// to the bottom, under the messages.

import styles from "./App.module.css";
import { MessageInput } from "./components/conversation/MessageInput";
import { MessageList } from "./components/conversation/MessageList";
import { Header } from "./components/header/Header";
import { UsMap } from "./components/map/UsMap";
import { NumbersPanel } from "./components/numbers/NumbersPanel";
import { ExampleQuestions } from "./components/welcome/ExampleQuestions";
import { WelcomeTitle } from "./components/welcome/WelcomeTitle";
import { useConversation } from "./hooks/useConversation";
import { useWideScreen } from "./hooks/useWideScreen";

export function App() {
    const conversation = useConversation();
    const isWide = useWideScreen();
    const hasStarted = conversation.messages.length > 0;
    const { openAnswer, closeNumbers } = conversation;

    return (
        <div className={styles.page}>
            <div className={styles.chat}>
                <UsMap showsFlight={!hasStarted} />
                <Header canStartOver={hasStarted} onStartOver={conversation.startOver} />

                <main className={hasStarted ? styles.conversation : styles.welcome}>
                    {!hasStarted && <WelcomeTitle />}
                    {hasStarted && <MessageList conversation={conversation} />}

                    <MessageInput isWaiting={conversation.isWaiting} onSend={conversation.ask} />

                    {!hasStarted && <ExampleQuestions onAsk={conversation.ask} />}

                    <p className={styles.note}>
                        The scores show a need for expansion. They do not include costs or income.
                    </p>
                </main>
            </div>

            {isWide && openAnswer !== null && (
                <NumbersPanel answer={openAnswer} onClose={closeNumbers} />
            )}
        </div>
    );
}
