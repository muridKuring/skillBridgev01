import { createContext } from 'react';
import type { RegisterPayload } from '../services/authServices';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  educationStatus: string;
  whatsapp?: string;
  isDemo?: boolean;
}

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  loginAsDemo: () => void;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);
