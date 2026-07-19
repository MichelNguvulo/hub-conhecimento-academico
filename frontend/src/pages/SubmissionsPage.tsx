import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

function getFileIcon(mime: string) {
  if (mime?.includes('pdf')) return '📄';
  if (mime?.includes('word') || mime?.includes('docx')) return '📝';
  if (mime?.includes('presentation') || mime?.includes('pptx')) return '📊';
  if (mime?.includes('zip')) return '📦';
  return '📎';
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function SubmissionsPage() {
  const { user, logout } = useAuth();
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.submissions.list()
      .then(setSubmissions)
      .catch(() => setSubmissions([]))
      .finally(() => setLoading(false));
  }, []);

  const handleDownloadFile = async (submissionId: string) => {
    try {
      const res = await fetch(api.submissions.viewFile(submissionId, true), {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      if (!res.ok) throw new Error('Ficheiro não encontrado');
      const blob = await res.blob();
      const contentDisp = res.headers.get('content-disposition');
      const filename = contentDisp?.match(/filename="?(.+?)"?$/)?.[1] || 'ficheiro';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = decodeURIComponent(filename);
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleViewFile = async (submissionId: string) => {
    try {
      const res = await fetch(api.submissions.viewFile(submissionId, false), {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      if (!res.ok) throw new Error('Ficheiro não encontrado');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDownloadReceipt = async (id: string, format: 'json' | 'pdf') => {
    try {
      const res = await api.submissions.receipt(id, format);
      if (!res.ok) throw new Error('Erro ao descarregar recibo');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `recibo-${id}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleVerify = async (id: string) => {
    try {
      const result = await api.submissions.verify(id);
      alert(`Verificação: ${result.isValid ? 'VÁLIDO ✓' : 'INVÁLIDO ✗'}\nHash: ${result.receiptHash}`);
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="text-xl font-bold text-primary-700">Hub de Conhecimento Académico</Link>
          <nav className="flex items-center gap-4">
            <Link to="/" className="text-sm text-gray-600 hover:text-primary-600">Feed</Link>
            <Link to="/dashboard" className="text-sm text-gray-600 hover:text-primary-600">Dashboard</Link>
            <div className="flex items-center gap-2 ml-4 pl-4 border-l">
              <span className="text-xs text-gray-500">{user?.name}</span>
              <button onClick={logout} className="text-xs text-red-500 hover:text-red-700">Sair</button>
            </div>
          </nav>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Submissões</h1>
          <p className="text-gray-500 mt-1">Histórico de submissões e recibos</p>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="card p-6 animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-1/3 mb-2" />
                <div className="h-3 bg-gray-200 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : submissions.length === 0 ? (
          <div className="text-center py-16 text-gray-500">
            <p className="text-lg">Nenhuma submissão encontrada</p>
            <Link to="/" className="btn-primary mt-4 inline-block">Explorar Conteúdos</Link>
          </div>
        ) : (
          <div className="space-y-4">
            {submissions.map((sub) => (
              <div key={sub.id} className="card p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold">{sub.content?.title}</h3>
                    {(user?.role === 'DOCENTE' || user?.role === 'ADMIN') && sub.student && (
                      <p className="text-sm text-gray-600 mt-1">Aluno: <strong>{sub.student.name}</strong> ({sub.student.email})</p>
                    )}
                    <p className="text-sm text-gray-500 mt-1">
                      Submetido: {new Date(sub.submittedAt).toLocaleString('pt-PT')}
                    </p>
                  </div>
                  <span className={`badge ${sub.status === 'SUBMETIDO' ? 'badge-blue' : sub.status === 'AVALIADO' ? 'badge-green' : 'badge-orange'}`}>
                    {sub.status}
                  </span>
                </div>

                {sub.files && sub.files.length > 0 && (
                  <div className="mt-4 bg-gray-50 rounded-xl p-4">
                    <p className="text-xs text-gray-400 mb-2">Ficheiro submetido:</p>
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{getFileIcon(sub.files[0].mimeType)}</span>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{sub.files[0].originalName}</p>
                        <p className="text-xs text-gray-400">
                          {sub.files[0].mimeType.split('/').pop()?.toUpperCase()} · {formatSize(sub.files[0].size)}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => handleViewFile(sub.id)} className="text-xs bg-white border px-3 py-1.5 rounded-lg hover:bg-gray-50">
                          👁 Ver
                        </button>
                        <button onClick={() => handleDownloadFile(sub.id)} className="text-xs bg-white border px-3 py-1.5 rounded-lg hover:bg-gray-50">
                          ⬇ Descarregar
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 pt-2 border-t border-gray-200">
                      <code className="text-[10px] text-gray-400 break-all font-mono">SHA-256: {sub.files[0].checksum}</code>
                    </div>
                  </div>
                )}

                {sub.receiptHash && (
                  <div className="mt-4 pt-4 border-t border-gray-100">
                    {sub.grade !== null && sub.grade !== undefined && (
                      <div className="mb-3 p-3 bg-blue-50 rounded-lg">
                        <p className="text-sm font-medium text-blue-700">Nota: {sub.grade}/20</p>
                        {sub.feedback && <p className="text-sm text-gray-600 mt-1">{sub.feedback}</p>}
                      </div>
                    )}
                    <p className="text-xs text-gray-400 mb-2">Hash de verificação:</p>
                    <code className="text-xs bg-gray-50 p-2 rounded block mb-3 break-all font-mono">{sub.receiptHash}</code>
                    <div className="flex gap-2 flex-wrap">
                      <button onClick={() => handleDownloadReceipt(sub.id, 'pdf')} className="btn-secondary text-xs">
                        📄 Recibo PDF
                      </button>
                      <button onClick={() => handleDownloadReceipt(sub.id, 'json')} className="btn-secondary text-xs">
                        📋 Recibo JSON
                      </button>
                      <button onClick={() => handleVerify(sub.id)} className="btn-secondary text-xs">
                        ✓ Verificar Integridade
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
