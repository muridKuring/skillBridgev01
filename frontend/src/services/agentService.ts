import { createDemoSession, createFreshSession } from '../data/agentData';
import type { AgentSession, Effect, TimedEffect } from '../types/agent';

/* Simulasi agen di memori (per user). Data kembali ke awal saat halaman di-refresh.
   Saat backend agen siap, ganti `planResponse` dan timer di bawah dengan pemanggilan API;
   komponen dan hook tidak perlu berubah. */

const sessions = new Map<string, AgentSession>();
const generations = new Map<string, number>();
const listeners = new Set<() => void>();
let counter = 0;

const nextId = () => `msg-${Date.now()}-${counter++}`;
const gen = (userId: string) => generations.get(userId) ?? 0;
const sessionKey = (userId: string) => `sb_agent_session_${userId}`;

function readSession(userId: string): AgentSession | null {
  try {
    const raw = localStorage.getItem(sessionKey(userId));
    if (!raw) return null;
    const session = JSON.parse(raw) as AgentSession;
    if (!Array.isArray(session.messages) || !Array.isArray(session.steps) || !Array.isArray(session.tasks)) return null;
    return {
      ...session,
      typing: false,
      steps: session.steps.map((item) =>
        item.status === 'running' ? { ...item, status: 'failed', label: 'Terhenti · Coba lagi' } : item,
      ),
    };
  } catch {
    return null;
  }
}

function commit(userId: string, next: AgentSession) {
  sessions.set(userId, next);
  try {
    localStorage.setItem(sessionKey(userId), JSON.stringify(next));
  } catch {
    // Sesi tetap berjalan selama tab ini masih terbuka.
  }
  listeners.forEach((l) => l());
}
function patch(userId: string, fn: (s: AgentSession) => AgentSession) {
  const current = sessions.get(userId);
  if (current) commit(userId, fn(current));
}

function applyEffect(s: AgentSession, e: Effect): AgentSession {
  if (e.kind === 'step') {
    return { ...s, steps: s.steps.map((st) => (st.id === e.id ? { ...st, status: e.status, label: e.label } : st)) };
  }
  return { ...s, tasks: s.tasks.map((t) => (t.id === e.id ? { ...t, done: e.done } : t)) };
}

const step = (id: string, status: 'running' | 'completed' | 'waiting', label: string, delay: number): TimedEffect => ({
  delay,
  effect: { kind: 'step', id, status, label },
});
const task = (id: string, delay: number): TimedEffect => ({ delay, effect: { kind: 'task', id, done: true } });

/** Aturan balasan sederhana berbasis kata kunci */
function planResponse(text: string, s: AgentSession): { reply: string; effects: TimedEffect[] } {
  const t = text.toLowerCase();
  const status = (id: string) => s.steps.find((x) => x.id === id)?.status;

  if (status('s1') === 'pending') {
    return {
      reply:
        'Siap! Aku mulai: baca profilmu, simpan analisis, riset pasar, lalu susun aset. Ekspor, publikasi, dan email tetap menunggu persetujuanmu.',
      effects: [
        step('s1', 'running', 'In Progress', 0),
        step('s1', 'completed', 'Completed', 900),
        step('s2', 'running', 'In Progress', 900),
        step('s2', 'completed', 'Completed', 1800),
        task('t1', 1800),
        step('s3', 'running', 'In Progress', 1800),
        step('s3', 'completed', 'Completed', 2800),
        task('t2', 2800),
        step('s4', 'running', 'In Progress', 2800),
        step('s4', 'completed', 'Completed', 5200),
        task('t4', 5200),
        step('s5', 'waiting', 'Menunggu Approval', 5200),
      ],
    };
  }

  if (/riset|pasar|retry|ulang/.test(t)) {
    if (status('s3') === 'failed') {
      return {
        reply: 'Oke, aku coba riset pasar lagi dengan model cadangan.',
        effects: [step('s3', 'running', 'In Progress · Retry 2/3', 0), step('s3', 'completed', 'Completed', 2000)],
      };
    }
    return { reply: 'Riset pasar sudah selesai. Hasilnya ada di halaman Opportunities.', effects: [] };
  }

  if (/harga|paket|tarif/.test(t)) {
    return {
      reply: 'Siap! Aku susun tiga paket (Hemat, Standar, Premium). Semua harga berlabel ESTIMASI sampai ada sumbernya.',
      effects: [task('t3', 1200)],
    };
  }

  if (/aset|portofolio|portfolio|proposal|pitch|draf/.test(t)) {
    if (status('s4') === 'completed') {
      return { reply: 'Draf aset sudah siap. Kamu bisa meninjau dan mengeditnya di Asset Preview.', effects: [] };
    }
    return {
      reply: 'Baik, aku selesaikan draf portofolio, proposal, dan pitch. Semuanya masih draf, belum dikirim.',
      effects: [step('s4', 'completed', 'Completed', 2200), task('t4', 2200), step('s5', 'waiting', 'Menunggu Approval', 2200)],
    };
  }

  if (/approval|setuju|menunggu|persetujuan/.test(t)) {
    const waiting = s.steps.filter((x) => x.status === 'waiting');
    return {
      reply: waiting.length
        ? `Ada ${waiting.length} langkah menunggu persetujuanmu: ${waiting.map((x) => x.title.toLowerCase()).join(', ')}. Buka Approval Center untuk meninjau.`
        : 'Belum ada langkah yang menunggu persetujuan.',
      effects: [],
    };
  }

  return {
    reply: 'Diterima! Aku jalankan sebagai draf. Aksi ekspor, publikasi, dan email tetap menunggu persetujuanmu.',
    effects: [],
  };
}

function schedule(userId: string, effects: TimedEffect[]) {
  const g = gen(userId);
  effects.forEach(({ delay, effect }) =>
    window.setTimeout(() => {
      if (gen(userId) === g) patch(userId, (s) => applyEffect(s, effect));
    }, delay),
  );
}

export const agentService = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  getSession(userId: string, isDemo: boolean): AgentSession {
    let s = sessions.get(userId);
    if (!s) {
      s = readSession(userId) ?? (isDemo ? createDemoSession() : createFreshSession());
      sessions.set(userId, s);
    }
    return s;
  },

  send(userId: string, text: string) {
    const current = sessions.get(userId);
    if (!current || current.typing) return;
    const { reply, effects } = planResponse(text, current);
    const g = gen(userId);
    commit(userId, { ...current, typing: true, messages: [...current.messages, { id: nextId(), role: 'user', text }] });

    window.setTimeout(() => {
      if (gen(userId) !== g) return;
      patch(userId, (s) => ({
        ...s,
        typing: false,
        messages: [...s.messages, { id: nextId(), role: 'agent', text: reply }],
      }));
      schedule(userId, effects);
    }, 900 + Math.min(text.length * 8, 600));
  },

  retryStep(userId: string, stepId: string) {
    const current = sessions.get(userId);
    const target = current?.steps.find((s) => s.id === stepId);
    if (!current || !target || target.status !== 'failed') return;
    const attempt = Number(/Retry (\d)\/3/.exec(target.label)?.[1] ?? 1) + 1;
    commit(userId, {
      ...current,
      messages: [...current.messages, { id: nextId(), role: 'agent', text: `Mencoba ulang: ${target.title.toLowerCase()} (percobaan ${attempt}/3).` }],
    });
    schedule(userId, [step(stepId, 'running', `In Progress · Retry ${attempt}/3`, 0), step(stepId, 'completed', 'Completed', 2000)]);
  },

  toggleTask(userId: string, taskId: string) {
    patch(userId, (s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)) }));
  },

  reset(userId: string, isDemo: boolean) {
    generations.set(userId, gen(userId) + 1);
    commit(userId, isDemo ? createDemoSession() : createFreshSession());
  },
};