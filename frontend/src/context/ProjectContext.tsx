import { createContext, useContext, useState, type ReactNode } from 'react';
import { PROJECTS } from '../data/projectsData';
const Context=createContext({projects:PROJECTS,setProjects:(_projects:typeof PROJECTS)=>{void _projects}});
export function ProjectProvider({children}:{children:ReactNode}){const [projects,setProjects]=useState(PROJECTS);return <Context.Provider value={{projects,setProjects}}>{children}</Context.Provider>}
export const useProjectsContext=()=>useContext(Context);
