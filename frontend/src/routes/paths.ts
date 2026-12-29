export const paths = {
  dashboard: '/dashboard', skillProfile: '/skill-profile', aiWorkspace: '/ai-workspace',
  opportunities: '/opportunities', businessPlan: '/business-plan', assetPreview: '/asset-preview',
  approvalCenter: '/approval-center', savedProjects: '/saved-projects',
};

export function buildAiWorkspaceRevisionPath(assetId: string): string {
  const params = new URLSearchParams({
    mode: 'asset-revision',
    assetId,
  });
  return `${paths.aiWorkspace}?${params.toString()}`;
}