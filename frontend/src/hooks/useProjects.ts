import { useState } from 'react';
import { PROJECTS } from '../data/projectsData';
export function useProjects(){ const [projects,setProjects]=useState(PROJECTS); return {projects,setProjects}; }
