import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';

export default function EnrollmentsPage() {
  const [disciplines, setDisciplines] = useState<any[]>([]);
  const [selectedDiscipline, setSelectedDiscipline] = useState<string>('');
  const [students, setStudents] = useState<any[]>([]);
  const [allStudents, setAllStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);

  useEffect(() => {
    api.disciplines.list().then(d => { setDisciplines(d); setLoading(false); });
  }, []);

  useEffect(() => {
    if (!selectedDiscipline) { setStudents([]); return; }
    api.disciplines.students(selectedDiscipline).then(setStudents);
  }, [selectedDiscipline]);

  useEffect(() => {
    if (!selectedDiscipline) { setAllStudents([]); return; }
    fetch('/api/auth/users?role=ALUNO', {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
    })
      .then(r => r.json())
      .then(setAllStudents)
      .catch(() => setAllStudents([]));
  }, [selectedDiscipline]);

  const enrolledIds = new Set(students.map((s: any) => s.id));
  const availableStudents = allStudents.filter((s: any) => !enrolledIds.has(s.id));

  const handleEnroll = async () => {
    if (!selectedDiscipline || selectedStudents.length === 0) return;
    setEnrolling(true);
    try {
      await api.disciplines.enroll(selectedDiscipline, selectedStudents);
      setSelectedStudents([]);
      const updated = await api.disciplines.students(selectedDiscipline);
      setStudents(updated);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setEnrolling(false);
    }
  };

  const handleUnenroll = async (studentId: string) => {
    if (!confirm('Remover aluno desta disciplina?')) return;
    try {
      await api.disciplines.unenroll(selectedDiscipline, studentId);
      const updated = await api.disciplines.students(selectedDiscipline);
      setStudents(updated);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const toggleStudent = (id: string) => {
    setSelectedStudents(prev =>
      prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]
    );
  };

  if (loading) return <div className="flex items-center justify-center h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" /></div>;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="text-sm text-gray-500 hover:text-primary-600">← Voltar</Link>
          <h1 className="text-lg font-semibold">Gestão de Inscrições</h1>
          <div />
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <div className="card p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">Selecionar Disciplina</h2>
          <select
            value={selectedDiscipline}
            onChange={(e) => setSelectedDiscipline(e.target.value)}
            className="input w-full"
          >
            <option value="">-- Escolha uma disciplina --</option>
            {disciplines.map(d => (
              <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
            ))}
          </select>
        </div>

        {selectedDiscipline && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card p-6">
              <h3 className="font-semibold mb-4">Alunos Inscritos ({students.length})</h3>
              {students.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">Nenhum aluno inscrito</p>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {students.map((student: any) => (
                    <div key={student.id} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                      <div>
                        <p className="text-sm font-medium">{student.name}</p>
                        <p className="text-xs text-gray-500">{student.email}</p>
                      </div>
                      <button
                        onClick={() => handleUnenroll(student.id)}
                        className="text-xs text-red-500 hover:text-red-700 px-2 py-1"
                      >
                        Remover
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card p-6">
              <h3 className="font-semibold mb-4">Inscrever Alunos</h3>
              {availableStudents.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">
                  {allStudents.length === 0 ? 'Nenhum aluno disponível na plataforma' : 'Todos os alunos já estão inscritos'}
                </p>
              ) : (
                <>
                  <div className="space-y-2 max-h-72 overflow-y-auto mb-4">
                    {availableStudents.map((student: any) => (
                      <label key={student.id} className="flex items-center gap-3 p-2 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100">
                        <input
                          type="checkbox"
                          checked={selectedStudents.includes(student.id)}
                          onChange={() => toggleStudent(student.id)}
                          className="rounded"
                        />
                        <div>
                          <p className="text-sm font-medium">{student.name}</p>
                          <p className="text-xs text-gray-500">{student.email}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                  <button
                    onClick={handleEnroll}
                    disabled={selectedStudents.length === 0 || enrolling}
                    className="btn-primary text-sm w-full"
                  >
                    {enrolling ? 'A inscrever...' : `Inscrever ${selectedStudents.length} aluno(s)`}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
