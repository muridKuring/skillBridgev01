import { createContext, useContext, type ReactNode } from 'react';
import { createFreshSession } from '../data/agentData';

const initialSession = createFreshSession();
const Context = createContext({
  messages: initialSession.messages,
  tasks: initialSession.tasks,
});

export function AgentProvider({ children }: { children: ReactNode }) {
  return (
    <Context.Provider value={{ messages: initialSession.messages, tasks: initialSession.tasks }}>
      {children}
    </Context.Provider>
  );
}

export const useAgent = () => useContext(Context);
