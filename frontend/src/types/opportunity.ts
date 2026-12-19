import type { Confidence, ConfidenceLevel } from './skill';

export interface MarketDataSource {
  label: string;
  url: string | null;
  note: string | null;
}

/** Representasi baris tabel `opportunities` dari PostgreSQL / API backend. */
export interface OpportunityRecord {
  id: string;
  skill_analysis_id?: string | null;
  user_id?: string;
  title: string;
  client_problem?: string | null;
  target_client?: string | null;
  fit_reason?: string | null;
  assumptions?: unknown;
  market_data_sources?: unknown;
  rationale?: string | null;
  confidence_level?: ConfidenceLevel | string | null;
  is_selected?: boolean | null;
  created_at?: string;
  updated_at?: string;
}

export interface ServiceIdea {
  id: string;
  skillAnalysisId: string | null;
  title: string;
  problem: string;
  client: string;
  fitReason: string;
  assumption: string;
  assumptions: string[];
  marketDataSources: MarketDataSource[];
  hasVerifiedSources: boolean;
  rationale: string;
  why: string[];
  check: string;
  confidence: Confidence;
  confidenceLevel: ConfidenceLevel;
  isSelected: boolean;
  createdAt?: string;
  updatedAt?: string;
  /** @deprecated Sementara untuk kompatibilitas data/service mock Tahap 3C–5. */
  priceMin: number;
  /** @deprecated Sementara untuk kompatibilitas data/service mock Tahap 3C–5. */
  priceMax: number;
  /** @deprecated Sementara untuk kompatibilitas data/service mock Tahap 3C–5. */
  recommended: boolean;
}

export interface OpportunityData {
  hasAnalysis: boolean;
  analysisId: string | null;
  ideas: ServiceIdea[];
  selectedId: string | null;
}