// The whole page: the header, the conversation or the welcome screen, and the message box.

import styles from "./App.module.css";
import { MessageInput } from "./components/conversation/MessageInput";
import { MessageList } from "./components/conversation/MessageList";
import { Header } from "./components/header/Header";
import { WelcomeScreen } from "./components/welcome/WelcomeScreen";
import { useConversation } from "./hooks/useConversation";

export function App() {
    const conversation = useConversation();
    const hasStarted = conversation.messages.length > 0;

    return (
        <div className={styles.page}>
            <Header canStartOver={hasStarted} onStartOver={conversation.startOver} />

            <main className={styles.content}>
                {!hasStarted && <WelcomeScreen onAsk={conversation.ask} />}
                {hasStarted && <MessageList conversation={conversation} />}
            </main>

            <MessageInput isWaiting={conversation.isWaiting} onSend={conversation.ask} />
        </div>
    );
}
