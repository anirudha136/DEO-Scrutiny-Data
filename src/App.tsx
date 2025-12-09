import React, { useEffect, useState } from 'react';

// Single-file React + TypeScript app meant to be dropped into a Vite + React + TS project as src/App.tsx
// Features:
// - Admin area to create form fields (form builder) and manage assemblies + candidates
// - Landing (data-entry) page that renders the built form
// - Selecting an assembly filters candidates; selecting candidate auto-populates party & address fields
// - Save submissions and download as CSV
// - Export/Import form configuration

// NOTE: This is a compact single-file app for demonstration. In production you should split into modules.

type FieldType = 'text' | 'textarea' | 'number' | 'date' | 'select';

type FieldDef = {
  id: string;
  label: string;
  key: string; // used as form key
  type: FieldType;
  required?: boolean;
  options?: string[]; // for select
};

type Candidate = {
  id: string;
  name: string;
  party?: string;
  address?: string;
};

type Assembly = {
  id: string;
  name: string;
  candidates: Candidate[];
};

const LOCAL_KEYS = {
  fields: 'deo_fields_v1',
  assemblies: 'deo_assemblies_v1',
  submissions: 'deo_submissions_v1',
};

const sampleFields: FieldDef[] = [
  { id: 'f1', label: "Candidate Name", key: 'candidate', type: 'select', required: true },
  { id: 'f2', label: "Party", key: 'party', type: 'text' },
  { id: 'f3', label: 'Address', key: 'address', type: 'textarea' },
  { id: 'f4', label: 'Grand Total of election expenses (Rs)', key: 'grand_total', type: 'number' },
  { id: 'f5', label: 'Date of declaration of result', key: 'declaration_date', type: 'date' },
];

const sampleAssemblies: Assembly[] = [
  {
    id: 'a1',
    name: 'Assembly A',
    candidates: [
      { id: 'c1', name: 'Alice Kumar', party: 'Party X', address: '123 A St, City' },
      { id: 'c2', name: 'Arjun Verma', party: 'Party Y', address: '45 B Lane, City' },
    ],
  },
  {
    id: 'a2',
    name: 'Assembly B',
    candidates: [
      { id: 'c3', name: 'Bhavna Patel', party: 'Party Z', address: '9 C Road, Town' },
    ],
  },
];

function uid(prefix = '') {
  return prefix + Math.random().toString(36).slice(2, 9);
}

export default function App() {
  const [mode, setMode] = useState<'landing' | 'admin'>('landing');

  const [fields, setFields] = useState<FieldDef[]>(() => {
    const raw = localStorage.getItem(LOCAL_KEYS.fields);
    if (raw) {
      try { return JSON.parse(raw) as FieldDef[]; } catch { }
    }
    return sampleFields;
  });

  const [assemblies, setAssemblies] = useState<Assembly[]>(() => {
    const raw = localStorage.getItem(LOCAL_KEYS.assemblies);
    if (raw) {
      try { return JSON.parse(raw) as Assembly[]; } catch { }
    }
    return sampleAssemblies;
  });

  const [submissions, setSubmissions] = useState<Record<string, string>[]>(() => {
    const raw = localStorage.getItem(LOCAL_KEYS.submissions);
    if (raw) {
      try { return JSON.parse(raw) as Record<string, string>[]; } catch { }
    }
    return [];
  });

  useEffect(() => {
    localStorage.setItem(LOCAL_KEYS.fields, JSON.stringify(fields));
  }, [fields]);
  useEffect(() => {
    localStorage.setItem(LOCAL_KEYS.assemblies, JSON.stringify(assemblies));
  }, [assemblies]);
  useEffect(() => {
    localStorage.setItem(LOCAL_KEYS.submissions, JSON.stringify(submissions));
  }, [submissions]);

  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', padding: 20, maxWidth: 1100, margin: '0 auto' }}>
      <header style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 18 }}>
        <h1 style={{ margin: 0 }}>DEO Scrutiny — Data Entry</h1>
        <nav style={{ marginLeft: 'auto' }}>
          <button onClick={() => setMode('landing')} disabled={mode === 'landing'}>Landing (Data entry)</button>
          <button onClick={() => setMode('admin')} style={{ marginLeft: 8 }} disabled={mode === 'admin'}>Admin</button>
        </nav>
      </header>

      {mode === 'landing' ? (
        <LandingPage
          fields={fields}
          assemblies={assemblies}
          onSave={(row) => setSubmissions(prev => [row, ...prev])}
          submissions={submissions}
        />
      ) : (
        <AdminPage
          fields={fields}
          setFields={setFields}
          assemblies={assemblies}
          setAssemblies={setAssemblies}
          submissions={submissions}
          setSubmissions={setSubmissions}
        />
      )}

      <footer style={{ marginTop: 28, fontSize: 13, color: '#555' }}>
        <div>Config saved to browser localStorage. You can export/import in Admin.</div>
      </footer>
    </div>
  );
}

function LandingPage({ fields, assemblies, onSave, submissions }: { fields: FieldDef[]; assemblies: Assembly[]; onSave: (r: Record<string, string>) => void; submissions: Record<string, string>[] }) {
  const [selectedAssemblyId, setSelectedAssemblyId] = useState<string | ''>('');
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | ''>('');
  const [formValues, setFormValues] = useState<Record<string, string>>({});

  useEffect(() => {
    // when candidate changes, auto-populate party & address if those keys exist
    if (!selectedCandidateId) return;
    const assembly = assemblies.find(a => a.candidates.some(c => c.id === selectedCandidateId));
    const cand = assembly?.candidates.find(c => c.id === selectedCandidateId);
    if (!cand) return;
    setFormValues(prev => {
      const next = { ...prev };
      // fill keys 'party' and 'address' if present in fields
      const partyField = fields.find(f => f.key.toLowerCase() === 'party');
      const addrField = fields.find(f => f.key.toLowerCase() === 'address');
      if (partyField && cand.party) next[partyField.key] = cand.party;
      if (addrField && cand.address) next[addrField.key] = cand.address;
      // also set candidate select key if exists
      const candidateField = fields.find(f => f.key.toLowerCase() === 'candidate');
      if (candidateField) next[candidateField.key] = cand.name;
      return next;
    });
  }, [selectedCandidateId, assemblies, fields]);

  const currentCandidates = selectedAssemblyId ? (assemblies.find(a => a.id === selectedAssemblyId)?.candidates ?? []) : [];
  // Hide candidate name input on landing page; candidate still selected via dropdown above
  const landingFields = fields.filter(f => f.key.toLowerCase() !== 'candidate');

  const handleChange = (key: string, value: string) => {
    setFormValues(prev => ({ ...prev, [key]: value }));
    // if user types into candidate name text (not the select), we don't sync candidateId
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    // validate required
    for (const f of landingFields) {
      if (f.required && !formValues[f.key]) {
        alert(`Please fill required field: ${f.label}`);
        return;
      }
    }
    // attach assembly and candidate ids for clarity
    const payload = { ...formValues } as Record<string, string>;
    if (selectedAssemblyId) payload['_assemblyId'] = selectedAssemblyId;
    if (selectedCandidateId) payload['_candidateId'] = selectedCandidateId;
    onSave(payload);
    alert('Saved locally');
    setFormValues({});
    setSelectedCandidateId('');
  };

  return (
    <div>
      <h2>Data Entry / Landing Page</h2>

      <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
        <div>
          <label>Assembly Constituency</label>
          <br />
          <select value={selectedAssemblyId} onChange={e => { setSelectedAssemblyId(e.target.value); setSelectedCandidateId(''); }}>
            <option value="">-- Select assembly --</option>
            {assemblies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>

        <div>
          <label>Candidate (filtered)</label>
          <br />
          <select value={selectedCandidateId} onChange={e => setSelectedCandidateId(e.target.value)} disabled={!selectedAssemblyId}>
            <option value="">-- Select candidate --</option>
            {currentCandidates.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>

        <div style={{ marginLeft: 'auto' }}>
          <button onClick={() => downloadCSV(submissions, 'deo_submissions.csv')}>Download submissions (CSV)</button>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {landingFields.map(f => (
            <div key={f.id}>
              <label style={{ display: 'block', fontWeight: 600 }}>{f.label}{f.required ? ' *' : ''}</label>
              {renderFieldInput(f, formValues[f.key] ?? '', (v) => handleChange(f.key, v))}
            </div>
          ))}
        </div>

        <div style={{ marginTop: 12 }}>
          <button type="submit">Save entry</button>
        </div>
      </form>

      <section style={{ marginTop: 18 }}>
        <h3>Recent submissions (latest first)</h3>
        {submissions.length === 0 ? <div>No submissions yet</div> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left' }}>
                <th style={{ borderBottom: '1px solid #ddd', padding: 8 }}>When</th>
                <th style={{ borderBottom: '1px solid #ddd', padding: 8 }}>Data</th>
              </tr>
            </thead>
            <tbody>
              {submissions.map((s, i) => (
                <tr key={i}>
                  <td style={{ padding: 8, verticalAlign: 'top' }}>{new Date().toLocaleString()}</td>
                  <td style={{ padding: 8, whiteSpace: 'pre-wrap' }}>{Object.entries(s).map(([k, v]) => `${k}: ${v}`).join('\n')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function renderFieldInput(f: FieldDef, value: string, onChange: (v: string) => void) {
  if (f.type === 'textarea') return <textarea value={value} onChange={e => onChange(e.target.value)} rows={3} style={{ width: '100%' }} />;
  if (f.type === 'select') return (
    <select value={value} onChange={e => onChange(e.target.value)} style={{ width: '100%' }}>
      <option value="">-- select --</option>
      {(f.options || []).map(o => <option key={o} value={o}>{o}</option>)}
    </select>
  );
  return <input value={value} onChange={e => onChange(e.target.value)} type={f.type} style={{ width: '100%' }} />;
}

function AdminPage({ fields, setFields, assemblies, setAssemblies, submissions, setSubmissions }:
  { fields: FieldDef[]; setFields: (v: FieldDef[]) => void; assemblies: Assembly[]; setAssemblies: (v: Assembly[]) => void; submissions: Record<string, string>[]; setSubmissions: (v: Record<string, string>[]) => void }) {

  // Field builder state
  const [editingField, setEditingField] = useState<Partial<FieldDef> | null>(null);

  // Assembly editor
  const [newAssemblyName, setNewAssemblyName] = useState('');
  const [selectedAssemblyForEdit, setSelectedAssemblyForEdit] = useState<string | ''>('');
  const [candidateName, setCandidateName] = useState('');
  const [candidateParty, setCandidateParty] = useState('');
  const [candidateAddress, setCandidateAddress] = useState('');

  const beginCreateField = () => setEditingField({ id: uid('f'), label: '', key: '', type: 'text' });
  const saveField = () => {
    if (!editingField) return;
    if (!editingField.label || !editingField.key) { alert('Provide label and key'); return; }
    const own: FieldDef = { id: editingField.id || uid('f'), label: editingField.label, key: editingField.key, type: (editingField.type as FieldType) || 'text', required: !!editingField.required, options: editingField.options };
    const exists = fields.find(f => f.id === own.id);
    if (exists) setFields(fields.map(f => f.id === own.id ? own : f));
    else setFields([own, ...fields]);
    setEditingField(null);
  };

  const deleteField = (id: string) => {
    if (!confirm('Delete field?')) return;
    setFields(fields.filter(f => f.id !== id));
  };

  const addAssembly = () => {
    if (!newAssemblyName) return alert('Provide name');
    setAssemblies([{ id: uid('a'), name: newAssemblyName, candidates: [] }, ...assemblies]);
    setNewAssemblyName('');
  };

  const addCandidateToAssembly = () => {
    if (!selectedAssemblyForEdit) return alert('Select assembly');
    if (!candidateName) return alert('Candidate name required');
    setAssemblies(assemblies.map(a => a.id === selectedAssemblyForEdit ? {
      ...a,
      candidates: [{ id: uid('c'), name: candidateName, party: candidateParty, address: candidateAddress }, ...a.candidates]
    } : a));
    setCandidateName(''); setCandidateParty(''); setCandidateAddress('');
  };

  const removeCandidate = (assemblyId: string, candidateId: string) => {
    if (!confirm('Delete candidate?')) return;
    setAssemblies(assemblies.map(a => a.id === assemblyId ? ({ ...a, candidates: a.candidates.filter(c => c.id !== candidateId) }) : a));
  };

  const exportConfig = () => {
    const payload = { fields, assemblies };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'deo_config.json'; a.click();
    URL.revokeObjectURL(url);
  };
  const importConfig = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result as string);
        if (parsed.fields && parsed.assemblies) {
          setFields(parsed.fields);
          setAssemblies(parsed.assemblies);
          alert('Imported');
        } else alert('Invalid file');
      } catch (e) { alert('Failed to read'); }
    };
    reader.readAsText(file);
  };

  return (
    <div>
      <h2>Admin</h2>
      <section style={{ marginBottom: 18 }}>
        <h3>Form fields</h3>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={beginCreateField}>Create new field</button>
          <button onClick={exportConfig}>Export config (JSON)</button>
          <label style={{ display: 'inline-block' }}>
            <input type="file" accept="application/json" style={{ display: 'none' }} onChange={e => importConfig(e.target.files?.[0] ?? null)} />
            <span style={{ marginLeft: 8, cursor: 'pointer' }}>Import config</span>
          </label>
        </div>

        <div style={{ marginTop: 12 }}>
          {editingField ? (
            <div style={{ border: '1px solid #ddd', padding: 12 }}>
              <div>
                <label>Label</label><br />
                <input value={editingField.label ?? ''} onChange={e => setEditingField({ ...editingField, label: e.target.value })} />
              </div>
              <div>
                <label>Key (machine key, lowercase no spaces)</label><br />
                <input value={editingField.key ?? ''} onChange={e => setEditingField({ ...editingField, key: e.target.value })} />
              </div>
              <div>
                <label>Type</label><br />
                <select value={editingField.type ?? 'text'} onChange={e => setEditingField({ ...editingField, type: e.target.value as FieldType })}>
                  <option value="text">Text</option>
                  <option value="textarea">Textarea</option>
                  <option value="number">Number</option>
                  <option value="date">Date</option>
                  <option value="select">Select</option>
                </select>
              </div>
              {editingField.type === 'select' && (
                <div>
                  <label>Options (comma separated)</label><br />
                  <input value={editingField.options?.join(',') ?? ''} onChange={e => setEditingField({ ...editingField, options: e.target.value.split(',').map(s => s.trim()) })} />
                </div>
              )}
              <div>
                <label><input type="checkbox" checked={!!editingField.required} onChange={e => setEditingField({ ...editingField, required: e.target.checked })} /> Required</label>
              </div>
              <div style={{ marginTop: 8 }}>
                <button onClick={saveField}>Save field</button>
                <button onClick={() => setEditingField(null)} style={{ marginLeft: 8 }}>Cancel</button>
              </div>
            </div>
          ) : (
            <div>
              {fields.map(f => (
                <div key={f.id} style={{ borderBottom: '1px solid #eee', padding: 8, display: 'flex', alignItems: 'center' }}>
                  <div style={{ flex: 1 }}><strong>{f.label}</strong> — <small>{f.key} ({f.type})</small></div>
                  <div>
                    <button onClick={() => setEditingField(f)}>Edit</button>
                    <button onClick={() => deleteField(f.id)} style={{ marginLeft: 8 }}>Delete</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section style={{ marginBottom: 18 }}>
        <h3>Assemblies & candidates</h3>
        <div style={{ display: 'flex', gap: 12 }}>
          <div>
            <input placeholder="New assembly name" value={newAssemblyName} onChange={e => setNewAssemblyName(e.target.value)} />
            <button onClick={addAssembly} style={{ marginLeft: 8 }}>Add</button>
          </div>
          <div>
            <label>Edit assembly</label><br />
            <select value={selectedAssemblyForEdit} onChange={e => setSelectedAssemblyForEdit(e.target.value)}>
              <option value="">-- select --</option>
              {assemblies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
        </div>

        {selectedAssemblyForEdit && (
          <div style={{ marginTop: 12, border: '1px solid #eee', padding: 12 }}>
            <h4>Candidates in {assemblies.find(a => a.id === selectedAssemblyForEdit)?.name}</h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 80px', gap: 8, alignItems: 'end' }}>
              <input placeholder="Candidate name" value={candidateName} onChange={e => setCandidateName(e.target.value)} />
              <input placeholder="Party" value={candidateParty} onChange={e => setCandidateParty(e.target.value)} />
              <input placeholder="Address" value={candidateAddress} onChange={e => setCandidateAddress(e.target.value)} />
              <div><button onClick={addCandidateToAssembly}>Add</button></div>
            </div>

            <div style={{ marginTop: 12 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={{ borderBottom: '1px solid #ddd', textAlign: 'left' }}>Name</th>
                    <th style={{ borderBottom: '1px solid #ddd', textAlign: 'left' }}>Party</th>
                    <th style={{ borderBottom: '1px solid #ddd', textAlign: 'left' }}>Address</th>
                    <th style={{ borderBottom: '1px solid #ddd' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {assemblies.find(a => a.id === selectedAssemblyForEdit)?.candidates.map(c => (
                    <tr key={c.id}>
                      <td style={{ padding: 6 }}>{c.name}</td>
                      <td style={{ padding: 6 }}>{c.party}</td>
                      <td style={{ padding: 6 }}>{c.address}</td>
                      <td style={{ padding: 6 }}><button onClick={() => removeCandidate(selectedAssemblyForEdit, c.id)}>Delete</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

          </div>
        )}
      </section>

      <section>
        <h3>Data & CSV</h3>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => downloadCSV(submissions, 'deo_submissions.csv')}>Download submissions CSV</button>
          <button onClick={() => { if (confirm('Clear all submissions?')) { setSubmissions([]); } }}>Clear submissions</button>
        </div>
      </section>
    </div>
  );
}

// Utility to download CSV from array of objects
function downloadCSV(rows: Record<string, string>[], filename = 'data.csv') {
  if (!rows || rows.length === 0) {
    alert('No rows to export');
    return;
  }
  // collect all unique keys to serve as headers
  const keys = Array.from(rows.reduce((set, r) => { Object.keys(r).forEach(k => set.add(k)); return set; }, new Set<string>()));
  const lines = [keys.join(',')];
  for (const r of rows) {
    const line = keys.map(k => {
      const cell = r[k] ?? '';
      // escape quotes
      if (cell.includes(',') || cell.includes('\n') || cell.includes('"')) {
        return '"' + cell.replace(/"/g, '""') + '"';
      }
      return cell;
    }).join(',');
    lines.push(line);
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}
