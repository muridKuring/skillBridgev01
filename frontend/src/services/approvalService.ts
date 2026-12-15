import { APPROVALS } from '../data/approvalsData';
export const approvalService = { getApprovals: () => Promise.resolve(APPROVALS), approve: (id: string) => Promise.resolve(id) };
