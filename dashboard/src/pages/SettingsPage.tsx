import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

interface ConfigRow {
  key: string;
  value: number;
}

export function SettingsPage() {
  const { role } = useAuth();
  const isAdmin = role === 'admin';
  const [rows, setRows] = useState<ConfigRow[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void supabase
      .from('app_config')
      .select('key, value')
      .order('key')
      .then(({ data }) => {
        if (data) {
          setRows(data.map((r) => ({ key: r.key as string, value: Number(r.value) })));
        }
      });
  }, []);

  async function saveRow(key: string, value: number) {
    if (!isAdmin || Number.isNaN(value) || value <= 0) return;
    const { error } = await supabase
      .from('app_config')
      .update({ value })
      .eq('key', key);
    setMessage(error ? error.message : `Saved ${key} = ${value}`);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-text">System Settings</h1>

      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        Warning: Changes to detection and clustering thresholds affect <strong>new reports only</strong>.
        {!isAdmin && ' (Read-only: only admin users can modify app_config.)'}
      </div>

      {message && (
        <div className="rounded-lg bg-blue-50 p-3 text-sm text-brand-primary">
          {message}
        </div>
      )}

      <div className="rounded-card bg-brand-card p-6 shadow-sm">
        <div className="space-y-3">
          {rows.map((r, idx) => (
            <div
              key={r.key}
              className="flex items-center justify-between border-b border-slate-100 pb-3"
            >
              <span className="font-mono text-sm text-brand-text">{r.key}</span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  disabled={!isAdmin}
                  value={r.value}
                  onChange={(e) => {
                    const next = [...rows];
                    next[idx] = { ...r, value: Number(e.target.value) };
                    setRows(next);
                  }}
                  className="w-28 rounded-lg border border-slate-200 px-3 py-1.5 text-sm disabled:bg-slate-50"
                />
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => void saveRow(r.key, r.value)}
                    className="rounded-lg bg-brand-primary px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Save
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
