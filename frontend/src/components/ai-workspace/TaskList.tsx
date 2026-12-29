import { useState } from 'react';
import type { AgentTask } from '../../types/agent';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';
import Checkbox from '../ui/Checkbox';

interface TaskListProps {
  tasks: AgentTask[];
  onToggle: (id: string) => void;
}

export default function TaskList({ tasks, onToggle }: TaskListProps) {
  const [editing, setEditing] = useState(false);
  const done = tasks.filter((t) => t.done).length;

  return (
    <Card
      title="Daftar Tugas"
      tone="yellow"
      eyebrowInline
      index={3}
      badge={
        <Badge tone="yellow">
          {done} dari {tasks.length}
        </Badge>
      }
    >
      <ul className="space-y-3">
        {tasks.map((t) => (
          <li key={t.id}>
            <Checkbox checked={t.done} label={t.label} readOnly={!editing} onChange={() => onToggle(t.id)} />
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button size="sm" onClick={() => setEditing((v) => !v)} aria-pressed={editing}>
          {editing ? 'Selesai' : 'Edit Daftar Tugas'}
        </Button>
        {editing ? (
          <p className="text-xs text-slate-600">Centang manual jika kamu sudah mengerjakannya sendiri.</p>
        ) : (
          <p className="text-xs text-slate-600">Agen mencentang otomatis saat langkahnya selesai.</p>
        )}
      </div>
    </Card>
  );
}