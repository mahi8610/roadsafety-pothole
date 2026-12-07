import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  DndContext,
  useDraggable,
  useDroppable,
  type DragEndEvent,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { apiFetch } from '../lib/api';
import type { MaintenanceRecord, MaintenanceStatus } from '../types/hazard';

const COLUMNS: Array<{ id: MaintenanceStatus; label: string }> = [
  { id: 'reported', label: 'Reported' },
  { id: 'assigned', label: 'Assigned' },
  { id: 'in_progress', label: 'In progress' },
  { id: 'repaired', label: 'Repaired' },
  { id: 'verified', label: 'Verified' },
];

function KanbanCard({
  record,
  onEdit,
}: {
  record: MaintenanceRecord;
  onEdit: (r: MaintenanceRecord) => void;
}) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({
    id: record.id,
  });

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className="cursor-grab rounded-lg border border-slate-200 bg-white p-3 shadow-sm"
    >
      <p className="font-mono text-xs text-brand-muted">
        Hazard {record.hazard_id.slice(0, 8)}
      </p>
      <p className="mt-1 text-sm font-semibold text-brand-text">
        {record.assigned_to || 'Unassigned'}
      </p>
      {record.due_date && (
        <p className="mt-0.5 text-xs text-brand-muted">Due: {record.due_date}</p>
      )}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => onEdit(record)}
        className="mt-2 text-xs font-semibold text-brand-primary hover:underline"
      >
        Edit
      </button>
    </div>
  );
}

function KanbanColumn({
  id,
  label,
  records,
  onEdit,
}: {
  id: MaintenanceStatus;
  label: string;
  records: MaintenanceRecord[];
  onEdit: (r: MaintenanceRecord) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <div
      ref={setNodeRef}
      className={`flex min-h-[380px] flex-col rounded-card p-3 ${
        isOver ? 'bg-blue-50' : 'bg-slate-100'
      }`}
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <span className="text-xs font-bold uppercase text-brand-text">{label}</span>
        <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-brand-muted">
          {records.length}
        </span>
      </div>
      <div className="space-y-2.5">
        {records.map((r) => (
          <KanbanCard key={r.id} record={r} onEdit={onEdit} />
        ))}
      </div>
    </div>
  );
}

export function MaintenancePage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<MaintenanceRecord | null>(null);
  const [assignee, setAssignee] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');

  const maintQ = useQuery({
    queryKey: ['maintenance'],
    queryFn: () => apiFetch<{ records: MaintenanceRecord[] }>('/api/maintenance'),
  });

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    const recordId = String(active.id);
    const nextStatus = String(over.id) as MaintenanceStatus;
    const current = (maintQ.data?.records ?? []).find((r) => r.id === recordId);
    if (!current || current.status === nextStatus) return;

    await apiFetch(`/api/maintenance/${recordId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    await queryClient.invalidateQueries({ queryKey: ['maintenance'] });
    await queryClient.invalidateQueries({ queryKey: ['hazards'] });
  }

  function openEdit(r: MaintenanceRecord) {
    setEditing(r);
    setAssignee(r.assigned_to ?? '');
    setDueDate(r.due_date ?? '');
    setNotes(r.notes ?? '');
  }

  async function saveEdit() {
    if (!editing) return;
    await apiFetch(`/api/maintenance/${editing.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        assignedTo: assignee,
        dueDate: dueDate || null,
        notes,
      }),
    });
    setEditing(null);
    await queryClient.invalidateQueries({ queryKey: ['maintenance'] });
  }

  const records = maintQ.data?.records ?? [];
  const repairHistory = records.filter(
    (r) => r.status === 'repaired' || r.status === 'verified'
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-text">Maintenance Kanban</h1>

      <DndContext onDragEnd={(e) => void handleDragEnd(e)}>
        <div className="grid grid-cols-5 gap-4">
          {COLUMNS.map((col) => (
            <KanbanColumn
              key={col.id}
              id={col.id}
              label={col.label}
              records={records.filter((r) => r.status === col.id)}
              onEdit={openEdit}
            />
          ))}
        </div>
      </DndContext>

      <div className="rounded-card bg-brand-card p-6 shadow-sm">
        <h2 className="text-base font-bold text-brand-text">Repair History</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {repairHistory.map((r) => (
            <li key={r.id} className="flex justify-between border-b border-slate-100 py-2">
              <span>
                Hazard {r.hazard_id.slice(0, 8)} — {r.assigned_to ?? 'Crew'}
              </span>
              <span className="capitalize text-status-safe">{r.status}</span>
            </li>
          ))}
          {repairHistory.length === 0 && (
            <li className="text-brand-muted">No completed repairs yet.</li>
          )}
        </ul>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md space-y-4 rounded-card bg-brand-card p-6 shadow-xl">
            <h2 className="text-lg font-bold">Edit Work Order</h2>
            <input
              type="text"
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
              placeholder="Assigned team"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              rows={3}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void saveEdit()}
                className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-white"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
