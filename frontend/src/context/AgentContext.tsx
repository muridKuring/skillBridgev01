import { createContext, useContext, type ReactNode } from 'react';
import { AGENT_MESSAGES, AGENT_TASKS } from '../data/agentData';
const Context=createContext({messages:AGENT_MESSAGES,tasks:AGENT_TASKS});
export function AgentProvider({children}:{children:ReactNode}){return <Context.Provider value={{messages:AGENT_MESSAGES,tasks:AGENT_TASKS}}>{children}</Context.Provider>}
export const useAgent=()=>useContext(Context);
