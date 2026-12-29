import { useEffect, useState } from 'react';
import { ticketsApi } from '../services/api';

export default function TechnicianSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const [list, setList] = useState<{ id: string; name: string; surname: string }[]>([]);
  useEffect(() => { ticketsApi.technicians().then(setList).catch(() => {}); }, []);
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2">
      <option value="">Non assegnato</option>
      {list.map((t) => <option key={t.id} value={t.id}>{t.name} {t.surname}</option>)}
    </select>
  );
}
