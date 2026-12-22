/** Nama tool yang dipakai agen. Satu sumber agar tidak salah ketik di banyak tempat. */
export const TOOL = {
  GET_USER_SKILLS: 'get_user_skills',
  SAVE_SKILL_ANALYSIS: 'save_skill_analysis',
  SEARCH_MARKET_DATA: 'search_market_data',
  CALCULATE_SERVICE_PRICING: 'calculate_service_pricing',
  SAVE_BUSINESS_PLAN: 'save_business_plan',
  GENERATE_BUSINESS_ASSET: 'generate_business_asset',
  SAVE_BUSINESS_ASSET: 'save_business_asset',
  FINALIZE_VERSION: 'finalize_version',
  EXPORT_ASSET_FILE: 'export_asset_file',
  PUBLISH_PORTFOLIO: 'publish_portfolio',
  SEND_PITCH_EMAIL: 'send_pitch_email',
} as const;

export type ToolName = (typeof TOOL)[keyof typeof TOOL];