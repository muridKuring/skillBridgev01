export type AssetKind = 'portfolio' | 'proposal' | 'pitch';

export interface PortfolioAsset {
  kind: 'portfolio';
  version: number;
  name: string;
  tagline: string;
  projects: string;
}
export interface ProposalAsset {
  kind: 'proposal';
  version: number;
  title: string;
  summary: string;
}
export interface PitchAsset {
  kind: 'pitch';
  version: number;
  to: string;
  subject: string;
  message: string;
}

export type Asset = PortfolioAsset | ProposalAsset | PitchAsset;

export interface AssetBundle {
  portfolio: PortfolioAsset;
  proposal: ProposalAsset;
  pitch: PitchAsset;
}

/** Permintaan approval yang sudah diajukan user (dibaca juga oleh Approval Center nanti) */
export interface AssetRequest {
  kind: AssetKind;
  version: number;
  requestedAt: string; // ISO
}
export type AssetRequests = Partial<Record<AssetKind, AssetRequest>>;

/** none: belum diajukan · pending: menunggu approval · stale: draf berubah setelah diajukan */
export type RequestStatus = 'none' | 'pending' | 'stale';

export type AssetLoadResult =
  | { status: 'ready'; assets: AssetBundle; requests: AssetRequests }
  | { status: 'no-plan' };