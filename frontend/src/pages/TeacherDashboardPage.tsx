import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';

export default function TeacherDashboardPage() {
  const [disciplines, setDisciplines] = useState<any[]>([]);
  const [selectedDiscipline, setSelectedDiscipline] = useState<string>('');
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [selectedStudent, setSelectedStudent] = useState<any>(null);

  useEffect(() => {
    api.disciplines.list().then(d => { setDisciplines(d); setLoading(false); });
  }, []);

  useEffect(() => {
    if (!selectedDiscipline) { setStudents([]); return; }
    setStudentsLoading(true);
    api.disciplines.students(selectedDiscipline).then(s => { setStudents(s); setStudentsLoading(false); });
  }, [selectedDiscipline]);

  if (loading) return <div className="flex items-center justify-center h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" /></div>;

  const contents = students[0]?.contentStatus?.map((cs: any) => ({ id: cs.contentId, title: cs.contentTitle })) || [];

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="text-sm text-gray-500 hover:text-primary-600">← Voltar</Link>
          <h1 className="text-lg font-semibold">Painel do Docente</h1>
          <Link to="/create" className="btn-primary text-sm">+ Conteúdo</Link>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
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
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <h2 className="text-lg font-semibold">Alunos Inscritos</h2>
                <span className="text-sm text-gray-500">{students.length} aluno{students.length !== 1 ? 's' : ''}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setViewMode('table')}
                  className={`text-xs px-3 py-1.5 rounded-lg ${viewMode === 'table' ? 'bg-primary-100 text-primary-700' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                >
                  Tabela
                </button>
                <button
                  onClick={() => setViewMode('grid')}
                  className={`text-xs px-3 py-1.5 rounded-lg ${viewMode === 'grid' ? 'bg-primary-100 text-primary-700' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                >
                  Grelha
                </button>
              </div>
            </div>

            {studentsLoading ? (
              <div className="text-center py-8 text-gray-500">A carregar alunos...</div>
            ) : students.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <p className="mb-2">Nenhum aluno inscrito nesta disciplina.</p>
                <p className="text-xs text-gray-400">Peça ao administrador para inscrever alunos.</p>
              </div>
            ) : viewMode === 'table' ? (
              <div className="card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 bg-gray-50">
                        <th className="text-left py-3 px-4 font-medium text-gray-600">Nome</th>
                        <th className="text-left py-3 px-4 font-medium text-gray-600">Email</th>
                        <th className="text-center py-3 px-4 font-medium text-gray-600">Submissões</th>
                        <th className="text-center py-3 px-4 font-medium text-gray-600">Estado</th>
                        <th className="text-center py-3 px-4 font-medium text-gray-600">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.map(student => {
                        const allSubmitted = student.submittedCount === student.totalContents && student.totalContents > 0;
                        const noneSubmitted = student.submittedCount === 0;
                        return (
                          <tr key={student.id} className="border-b border-gray-100 hover:bg-gray-50">
                            <td className="py-3 px-4 font-medium">{student.name}</td>
                            <td className="py-3 px-4 text-gray-500">{student.email}</td>
                            <td className="py-3 px-4 text-center">
                              <span className={`font-medium ${allSubmitted ? 'text-green-600' : noneSubmitted ? 'text-red-600' : 'text-yellow-600'}`}>
                                {student.submittedCount}
                              </span>
                              <span className="text-gray-400"> / {student.totalContents}</span>
                            </td>
                            <td className="py-3 px-4 text-center">
                              {allSubmitted ? (
                                <span className="badge badge-green text-xs">Entregue</span>
                              ) : noneSubmitted ? (
                                <span className="badge bg-red-100 text-red-700 text-xs">Não entregue</span>
                              ) : (
                                <span className="badge bg-yellow-100 text-yellow-800 text-xs">Parcial</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-center">
                              <button
                                onClick={() => setSelectedStudent(selectedStudent?.id === student.id ? null : student)}
                                className="text-xs text-primary-600 hover:text-primary-800"
                              >
                                {selectedStudent?.id === student.id ? 'Fechar' : 'Detalhes'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {selectedStudent && (
                  <div className="border-t border-gray-200 p-4 bg-gray-50">
                    <h4 className="font-medium mb-3">Detalhes de {selectedStudent.name}</h4>
                    <div className="space-y-2">
                      {selectedStudent.contentStatus?.map((cs: any) => (
                        <div key={cs.contentId} className="flex items-center justify-between text-sm p-2 bg-white rounded-lg">
                          <span className="text-gray-700">{cs.contentTitle}</span>
                          <div className="flex items-center gap-2">
                            {cs.submitted ? (
                              <>
                                <span className="badge badge-green text-xs">Entregue</span>
                                {cs.submission.grade != null && (
                                  <span className="text-xs font-medium text-primary-600">Nota: {cs.submission.grade}/20</span>
                                )}
                                {cs.submission.files?.[0] && (
                                  <a
                                    href={`/api/files/view/${cs.submission.files[0].id}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-xs text-blue-600 hover:text-blue-800"
                                  >
                                    📄 Ver
                                  </a>
                                )}
                              </>
                            ) : (
                              <span className="badge bg-red-100 text-red-700 text-xs">Não entregue</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="card p-6">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-200">
                        <th className="text-left py-3 px-3 font-medium text-gray-600 sticky left-0 bg-white">Aluno</th>
                        {contents.map((c: any) => (
                          <th key={c.id} className="text-center py-3 px-2 font-medium text-gray-600 min-w-[120px]">
                            <div className="truncate max-w-[120px]" title={c.title}>{c.title}</div>
                          </th>
                        ))}
                        <th className="text-center py-3 px-3 font-medium text-gray-600">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.map(student => (
                        <tr key={student.id} className="border-b border-gray-100 hover:bg-gray-50">
                          <td className="py-2 px-3 font-medium sticky left-0 bg-white">{student.name}</td>
                          {student.contentStatus?.map((cs: any) => (
                            <td key={cs.contentId} className="py-2 px-2 text-center">
                              {cs.submitted ? (
                                <div className="flex flex-col items-center gap-0.5">
                                  <span className="text-green-600 text-lg">✓</span>
                                  {cs.submission.grade != null && (
                                    <span className="text-[10px] text-primary-600">{cs.submission.grade}/20</span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-red-400 text-lg">✗</span>
                              )}
                            </td>
                          ))}
                          <td className="py-2 px-3 text-center">
                            <span className={`font-medium text-sm ${student.submittedCount === student.totalContents ? 'text-green-600' : 'text-gray-600'}`}>
                              {student.submittedCount}/{student.totalContents}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
