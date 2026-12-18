import { TOOL } from '../constants/toolNames';
import type { AgentSession, AgentTask, ExecutionStep } from '../types/agent';

export const AGENT_GREETING =
  'Halo! Aku SkillBridge Agent. Ceritakan tujuanmu, nanti aku jalankan sebagai draf. Ekspor, publikasi, dan email selalu menunggu persetujuanmu.';

export const QUICK_PROMPTS = [
  'Susun paket & harga',
  'Selesaikan draf aset',
  'Coba riset pasar lagi',
  'Apa yang menunggu approval?',
];

const freshSteps = (): ExecutionStep[] => [
  { id: 's1', title: 'Mengambil profil', tool: TOOL.GET_USER_SKILLS, status: 'pending', label: 'Pending' },
  { id: 's2', title: 'Menyimpan analisis', tool: TOOL.SAVE_SKILL_ANALYSIS, status: 'pending', label: 'Pending' },
  { id: 's3', title: 'Riset pasar', tool: TOOL.SEARCH_MARKET_DATA, status: 'pending', label: 'Pending' },
  { id: 's4', title: 'Menyusun aset', tool: TOOL.GENERATE_BUSINESS_ASSET, status: 'pending', label: 'Pending' },
  { id: 's5', title: 'Publikasi portofolio', tool: TOOL.PUBLISH_PORTFOLIO, status: 'pending', label: 'Pending' },
  { id: 's6', title: 'Kirim pitch', tool: TOOL.SEND_PITCH_EMAIL, status: 'pending', label: 'Pending' },
];

const freshTasks = (): AgentTask[] => [
  { id: 't1', label: 'Analisis skill', done: false },
  { id: 't2', label: 'Riset peluang', done: false },
  { id: 't3', label: 'Susun paket & harga', done: false },
  { id: 't4', label: 'Buat aset', done: false },
];

/** Sesi kosong untuk user baru */
export const createFreshSession = (): AgentSession => ({
  messages: [{ id: 'm0', role: 'agent', text: AGENT_GREETING }],
  steps: freshSteps(),
  tasks: freshTasks(),
  typing: false,
});

/** Sesi contoh untuk akun demo, sama seperti desain */
export const createDemoSession = (): AgentSession => {
  const steps = freshSteps();
  const set = (i: number, patch: Partial<ExecutionStep>) => Object.assign(steps[i], patch);
  set(0, { status: 'completed', label: 'Completed' });
  set(1, { status: 'completed', label: 'Completed' });
  set(2, { title: 'Riset pasar · model cadangan siap', status: 'failed', label: 'Gagal · Retry 1/3' });
  set(3, { status: 'running', label: 'In Progress' });
  set(4, { status: 'waiting', label: 'Menunggu Approval' });

  const tasks = freshTasks();
  tasks[0].done = true;
  tasks[1].done = true;

  return {
    messages: [
      { id: 'm1', role: 'user', text: 'Bantu aku mengubah skill UI/UX menjadi jasa dan dapat klien pertama.' },
      { id: 'm2', role: 'agent', text: 'Baik! Draf berjalan otomatis; ekspor, publikasi, dan email menunggu persetujuanmu.' },
    ],
    steps,
    tasks,
    typing: false,
  };
};