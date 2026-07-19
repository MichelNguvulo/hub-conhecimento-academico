import { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import ProgressBar from '../components/ProgressBar';
import FileUpload from '../components/FileUpload';

const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.pptx', '.zip'];
const ALLOWED_MIME = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/zip',
  'application/x-zip-compressed',
];

function getFileIcon(mime: string) {
  if (mime.includes('pdf')) return '📄';
  if (mime.includes('word') || mime.includes('docx')) return '📝';
  if (mime.includes('presentation') || mime.includes('pptx')) return '📊';
  if (mime.includes('zip')) return '📦';
  return '📎';
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ContentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [content, setContent] = useState<any>(null);
  const [progress, setProgress] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const isDocente = user?.role === 'DOCENTE' || user?.role === 'ADMIN';
  const isAluno = user?.role === 'ALUNO';

  const reloadContent = () => { if (id) api.contents.get(id).then(setContent); };

  useEffect(() => {
    if (!id) return;
    Promise.all([
      api.contents.get(id),
      api.progress.getContent(id).catch(() => null),
    ])
      .then(([c, p]) => { setContent(c); setProgress(p); })
      .finally(() => setLoading(false));
  }, [id]);

  const handleCompleteSession = async (sessionId: string) => {
    try {
      await api.progress.completeSession(sessionId);
      const p = await api.progress.getContent(id!);
      setProgress(p);
    } catch (err: any) { alert(err.message); }
  };

  const handleToggleVisibility = async (fileId: string, currentVisible: boolean) => {
    try {
      await api.files.toggleVisibility(fileId, !currentVisible);
      reloadContent();
    } catch (err: any) { alert(err.message); }
  };

  const handleDeleteFile = async (fileId: string) => {
    if (!confirm('Eliminar este ficheiro?')) return;
    try {
      await api.files.remove(fileId);
      reloadContent();
    } catch (err: any) { alert(err.message); }
  };

  const validateFile = (file: File): string | null => {
    const ext = '.' + file.name.split('.').pop()?.toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) return `Extensão não permitida: ${ext}`;
    if (!ALLOWED_MIME.includes(file.type) && file.type !== '') return `Tipo não permitido: ${file.type}`;
    if (file.size > 50 * 1024 * 1024) return 'Ficheiro demasiado grande (máx 50MB)';
    return null;
  };

  if (loading) return <div className="flex items-center justify-center h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" /></div>;
  if (!content) return <div className="text-center py-16 text-gray-500">Conteúdo não encontrado</div>;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center">
          <Link to="/" className="text-sm text-gray-500 hover:text-primary-600 mr-4">← Voltar</Link>
          <h1 className="text-lg font-semibold truncate">{content.title}</h1>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <ContentHeader content={content} isAluno={isAluno} isDocente={isDocente} reloadContent={reloadContent} />
        {progress && <ProgressCard progress={progress} />}
        <SessionList
          content={content} progress={progress} isAluno={isAluno} isDocente={isDocente}
          onComplete={handleCompleteSession} onToggleVisibility={handleToggleVisibility}
          onDeleteFile={handleDeleteFile} reloadContent={reloadContent} id={id!}
        />
        {isDocente && <DocenteSubmissions contentId={id!} />}
      </main>

      <SubmitModal content={content} isAluno={isAluno} validateFile={validateFile} getFileIcon={getFileIcon} formatSize={formatSize} />
    </div>
  );
}

function ContentHeader({ content, isAluno, isDocente, reloadContent }: any) {
  const [showCreateSession, setShowCreateSession] = useState(false);
  const [newSessionTitle, setNewSessionTitle] = useState('');
  const [newSessionDesc, setNewSessionDesc] = useState('');
  const [creating, setCreating] = useState(false);

  const handleCreateSession = async () => {
    if (!newSessionTitle.trim()) return;
    setCreating(true);
    try {
      const order = (content.sessions?.length || 0) + 1;
      await api.sessions.create(content.discipline.id, {
        contentId: content.id,
        title: newSessionTitle,
        description: newSessionDesc || undefined,
        order,
      });
      setShowCreateSession(false);
      setNewSessionTitle('');
      setNewSessionDesc('');
      reloadContent();
    } catch (err: any) { alert(err.message); }
    finally { setCreating(false); }
  };

  return (
    <div className="card p-6 mb-6">
      <div className="flex items-start justify-between mb-4">
        <div>
          <span className="badge badge-blue mb-2">{content.category}</span>
          <h2 className="text-2xl font-bold">{content.title}</h2>
        </div>
        {isDocente && (
          <div className="flex items-center gap-2">
            <button onClick={() => setShowCreateSession(!showCreateSession)} className="btn-primary text-sm">
              + Sessão
            </button>
          </div>
        )}
      </div>
      {content.description && <p className="text-gray-600 mb-4">{content.description}</p>}
      <div className="flex items-center gap-4 text-sm text-gray-500">
        <span>Disciplina: <strong>{content.discipline?.name}</strong></span>
        <span>Autor: <strong>{content.author?.name}</strong></span>
      </div>

      {isDocente && content.sessions?.length > 0 && (
        <div className="mt-4 pt-4 border-t border-gray-100 bg-primary-50 rounded-lg p-3">
          <p className="text-sm text-primary-700 flex items-center gap-2">
            <span className="text-lg">📎</span>
            <span>Para publicar material de apoio, clique em <strong>"📎 Upload"</strong> dentro de cada sessão abaixo.</span>
          </p>
        </div>
      )}

      {showCreateSession && (
        <div className="mt-4 pt-4 border-t border-gray-100 space-y-3">
          <input
            value={newSessionTitle}
            onChange={(e) => setNewSessionTitle(e.target.value)}
            placeholder="Título da sessão (ex: Semana 1, Capítulo I)"
            className="input w-full text-sm"
          />
          <input
            value={newSessionDesc}
            onChange={(e) => setNewSessionDesc(e.target.value)}
            placeholder="Descrição (opcional)"
            className="input w-full text-sm"
          />
          <div className="flex gap-2">
            <button onClick={() => setShowCreateSession(false)} className="btn-secondary text-sm">Cancelar</button>
            <button onClick={handleCreateSession} disabled={creating || !newSessionTitle.trim()} className="btn-primary text-sm">
              {creating ? 'A criar...' : 'Criar Sessão'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ProgressCard({ progress }: any) {
  return (
    <div className="card p-6 mb-6">
      <h3 className="font-semibold mb-3">Progresso</h3>
      <ProgressBar percentage={progress.percentage} />
      <p className="text-sm text-gray-500 mt-2">
        {progress.completedSessions} de {progress.totalSessions} sessões concluídas
      </p>
    </div>
  );
}

function SessionList({ content, progress, isAluno, isDocente, onComplete, onToggleVisibility, onDeleteFile, reloadContent, id }: any) {
  return (
    <>
      <h3 className="text-lg font-semibold mb-4">Sessões</h3>
      <div className="space-y-4">
        {content.sessions?.map((session: any) => {
          const sessionProgress = progress?.sessions?.find((s: any) => s.sessionId === session.id);
          const isAvailable = sessionProgress?.isAvailable ?? true;
          const isCompleted = sessionProgress?.isCompleted ?? false;

          return (
            <SessionCard
              key={session.id} session={session} isAvailable={isAvailable} isCompleted={isCompleted}
              isAluno={isAluno} isDocente={isDocente} onComplete={onComplete}
              onToggleVisibility={onToggleVisibility} onDeleteFile={onDeleteFile}
              reloadContent={reloadContent} contentId={id}
            />
          );
        })}
      </div>
    </>
  );
}

function SessionCard({ session, isAvailable, isCompleted, isAluno, isDocente, onComplete, onToggleVisibility, onDeleteFile, reloadContent, contentId }: any) {
  const [showUpload, setShowUpload] = useState(false);
  const [showLinks, setShowLinks] = useState(false);
  const [links, setLinks] = useState<any[]>([]);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [addingLink, setAddingLink] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const loadLinks = async () => {
    try { const l = await api.links.list(session.id); setLinks(l); } catch {}
  };

  const handleAddLink = async () => {
    if (!linkTitle.trim() || !linkUrl.trim()) return;
    setAddingLink(true);
    try {
      await api.links.create({ sessionId: session.id, title: linkTitle, url: linkUrl });
      setLinkTitle(''); setLinkUrl('');
      loadLinks();
      reloadContent();
    } catch (err: any) { alert(err.message); }
    finally { setAddingLink(false); }
  };

  const handleDeleteLink = async (linkId: string) => {
    setDeleting(linkId);
    try { await api.links.remove(linkId); loadLinks(); reloadContent(); } catch (err: any) { alert(err.message); }
    finally { setDeleting(null); }
  };

  const handleDeleteSession = async () => {
    if (!confirm('Eliminar esta sessão e todos os seus ficheiros?')) return;
    try { await api.sessions.delete(session.id); reloadContent(); } catch (err: any) { alert(err.message); }
  };

  return (
    <div className={`card p-5 ${!isAvailable ? 'opacity-50' : ''}`}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs text-gray-400">#{session.order}</span>
            <h4 className="font-medium">{session.title}</h4>
            {isCompleted && <span className="badge badge-green text-[10px]">Concluída</span>}
            {!isAvailable && <span className="badge bg-yellow-100 text-yellow-800 text-[10px]">Aguarda materiais</span>}
          </div>
          {session.description && <p className="text-sm text-gray-500">{session.description}</p>}
        </div>
        <div className="flex items-center gap-2">
          {isDocente && (
            <>
              <button onClick={() => { setShowUpload(!showUpload); if (!showLinks) setShowLinks(false); }} className={`flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg transition-colors ${showUpload ? 'bg-primary-100 text-primary-700 ring-2 ring-primary-300' : 'bg-primary-600 text-white hover:bg-primary-700 shadow-sm'}`}>
                <span>📎</span> Upload
              </button>
              <button onClick={() => { setShowLinks(!showLinks); if (!showUpload) setShowUpload(false); }} className="btn-secondary text-xs">
                + Link
              </button>
              <button onClick={handleDeleteSession} className="text-xs text-red-500 hover:text-red-700 px-2">✕</button>
            </>
          )}
          {isAluno && isAvailable && !isCompleted && (
            <button onClick={() => onComplete(session.id)} className="btn-primary text-xs">Concluir</button>
          )}
        </div>
      </div>

      {/* Support Files */}
      {session.supportFiles?.length > 0 && (
        <div className="mt-3 pt-3 border-t border-gray-100">
          <p className="text-xs text-gray-400 mb-2">Materiais de apoio:</p>
          <div className="flex flex-wrap gap-2">
            {session.supportFiles.map((file: any) => (
              <div key={file.id} className="flex items-center gap-1 text-xs bg-gray-50 hover:bg-gray-100 px-3 py-1.5 rounded-lg">
                <Link to={`/file/${file.id}`} className="flex items-center gap-1">
                  <span>{getFileIcon(file.mimeType)}</span>
                  <span className="truncate max-w-[150px]">{file.originalName}</span>
                </Link>
                {file.mandatory && <span className="text-red-500">*</span>}
                {isDocente && (
                  <div className="flex items-center gap-1 ml-1">
                    <button
                      onClick={() => onToggleVisibility(file.id, file.visible)}
                      className={`text-[10px] px-1.5 py-0.5 rounded ${file.visible ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-500'}`}
                      title={file.visible ? 'Visível aos alunos — clique para ocultar' : 'Oculto dos alunos — clique para mostrar'}
                    >
                      {file.visible ? '👁' : '🚫'}
                    </button>
                    <button onClick={() => onDeleteFile(file.id)} className="text-[10px] text-red-400 hover:text-red-600" title="Eliminar">✕</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Links */}
      {session.links?.length > 0 && (
        <div className="mt-3 pt-3 border-t border-gray-100">
          <p className="text-xs text-gray-400 mb-2">Links externos:</p>
          <div className="flex flex-wrap gap-2">
            {session.links.map((link: any) => (
              <a key={link.id} href={link.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs bg-blue-50 hover:bg-blue-100 text-blue-700 px-3 py-1.5 rounded-lg">
                🔗 <span className="truncate max-w-[150px]">{link.title}</span>
                {isDocente && (
                  <button onClick={(e) => { e.preventDefault(); handleDeleteLink(link.id); }} className="text-red-400 hover:text-red-600 ml-1" disabled={deleting === link.id}>✕</button>
                )}
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Docente Links Manager */}
      {showLinks && isDocente && (
        <div className="mt-4 pt-4 border-t border-gray-100 space-y-3" onClick={() => { if (links.length === 0) loadLinks(); }}>
          <p className="text-xs font-medium text-gray-600">Adicionar Link Externo</p>
          <input value={linkTitle} onChange={(e) => setLinkTitle(e.target.value)} placeholder="Nome do link (ex: Vídeo Aula)" className="input w-full text-sm" />
          <input value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="URL (https://...)" className="input w-full text-sm" />
          <div className="flex gap-2">
            <button onClick={() => setShowLinks(false)} className="btn-secondary text-sm">Fechar</button>
            <button onClick={handleAddLink} disabled={addingLink || !linkTitle.trim() || !linkUrl.trim()} className="btn-primary text-sm">
              {addingLink ? '...' : 'Adicionar'}
            </button>
          </div>
        </div>
      )}

      {/* Docente Upload */}
      {showUpload && isDocente && (
        <div className="mt-4 pt-4 border-t border-gray-100">
          <FileUpload
            sessionId={session.id}
            onUploadComplete={() => { setShowUpload(false); reloadContent(); }}
          />
        </div>
      )}
    </div>
  );
}

function DocenteSubmissions({ contentId }: { contentId: string }) {
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewingFile, setViewingFile] = useState<string | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [gradingId, setGradingId] = useState<string | null>(null);
  const [grade, setGrade] = useState('');
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.submissions.list({ contentId }).then(s => { setSubmissions(s); setLoading(false); });
  }, [contentId]);

  useEffect(() => {
    if (!viewingFile) { if (pdfBlobUrl) { URL.revokeObjectURL(pdfBlobUrl); setPdfBlobUrl(null); } return; }
    const sub = submissions.find(s => s.id === viewingFile);
    if (!sub?.files?.[0]?.mimeType?.includes('pdf')) return;
    fetch(api.submissions.viewFile(viewingFile, false), {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
    })
      .then(r => r.blob())
      .then(blob => { setPdfBlobUrl(URL.createObjectURL(blob)); })
      .catch(() => {});
    return () => { if (pdfBlobUrl) URL.revokeObjectURL(pdfBlobUrl); };
  }, [viewingFile]);

  const handleGrade = async (submissionId: string) => {
    setSaving(true);
    try {
      const g = grade.trim() !== '' ? parseFloat(grade) : undefined;
      const f = feedback.trim() || undefined;
      await api.grades.set(submissionId, g, f);
      setGradingId(null); setGrade(''); setFeedback('');
      api.submissions.list({ contentId }).then(setSubmissions);
    } catch (err: any) { alert(err.message); }
    finally { setSaving(false); }
  };

  if (loading) return null;

  return (
    <div className="mt-8">
      <h3 className="text-lg font-semibold mb-4">Submissões dos Alunos ({submissions.length})</h3>
      {submissions.length === 0 ? (
        <div className="card p-6 text-center text-gray-500">Nenhuma submissão recebida ainda</div>
      ) : (
        <div className="space-y-3">
          {submissions.map(sub => (
            <div key={sub.id} className="card p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-medium">{sub.student?.name || sub.student?.email}</p>
                  <p className="text-xs text-gray-500">
                    {sub.files?.[0]?.originalName} — {sub.files?.[0] ? formatSize(sub.files[0].size) : ''}
                  </p>
                  <p className="text-xs text-gray-400">{new Date(sub.submittedAt).toLocaleString('pt-PT')}</p>
                  {sub.grade !== null && sub.grade !== undefined && (
                    <div className="mt-2 p-2 bg-blue-50 rounded text-sm">
                      <span className="font-medium text-blue-700">Nota: {sub.grade}/20</span>
                      {sub.feedback && <p className="text-xs text-gray-600 mt-1">{sub.feedback}</p>}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className={`badge text-xs ${sub.status === 'AVALIADO' ? 'badge-green' : 'badge-blue'}`}>{sub.status}</span>
                  {sub.files?.[0]?.mimeType?.includes('pdf') && (
                    <button
                      onClick={() => setViewingFile(viewingFile === sub.id ? null : sub.id)}
                      className="btn-secondary text-xs"
                    >
                      {viewingFile === sub.id ? 'Fechar' : 'Ver PDF'}
                    </button>
                  )}
                  <a
                    href={api.submissions.viewFile(sub.id, true)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary text-xs"
                    onClick={(e) => {
                      e.preventDefault();
                      fetch(api.submissions.viewFile(sub.id, true), {
                        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
                      }).then(r => r.blob()).then(blob => {
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = sub.files?.[0]?.originalName || 'submission';
                        a.click();
                        URL.revokeObjectURL(url);
                      });
                    }}
                  >
                    ⬇
                  </a>
                  <button
                    onClick={() => { setGradingId(gradingId === sub.id ? null : sub.id); setGrade(sub.grade?.toString() || ''); setFeedback(sub.feedback || ''); }}
                    className="btn-primary text-xs"
                  >
                    {gradingId === sub.id ? 'Fechar' : 'Avaliar'}
                  </button>
                </div>
              </div>

              {viewingFile === sub.id && sub.files?.[0]?.mimeType?.includes('pdf') && (
                <div className="mt-3 pt-3 border-t border-gray-100">
                  {pdfBlobUrl ? (
                    <iframe
                      src={`${pdfBlobUrl}#toolbar=0`}
                      className="w-full h-[500px] border rounded-lg"
                      title={`PDF - ${sub.student?.name}`}
                    />
                  ) : (
                    <div className="text-center py-8 text-gray-500">A carregar PDF...</div>
                  )}
                </div>
              )}

              {gradingId === sub.id && (
                <div className="mt-3 pt-3 border-t border-gray-100 space-y-3">
                  <div className="flex items-center gap-3">
                    <label className="text-sm font-medium text-gray-600">Nota (0-20):</label>
                    <input
                      type="number" min="0" max="20" step="0.5"
                      value={grade}
                      onChange={(e) => setGrade(e.target.value)}
                      className="input w-24 text-sm"
                      placeholder="0"
                    />
                  </div>
                  <textarea
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="Feedback privado ao aluno..."
                    className="input w-full text-sm"
                    rows={3}
                  />
                  <button onClick={() => handleGrade(sub.id)} disabled={saving} className="btn-primary text-sm">
                    {saving ? 'A guardar...' : 'Guardar Avaliação'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SubmitModal({ content, isAluno, validateFile, getFileIcon, formatSize }: any) {
  const [show, setShow] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState<any>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);

  if (!isAluno) return null;

  const handleFileSelect = (f: File) => {
    const err = validateFile(f);
    if (err) { setError(err); setFile(null); return; }
    setError(''); setFile(f);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFileSelect(f);
  };

  const handleSubmit = async () => {
    if (!file) return;
    setSubmitting(true); setError('');
    try {
      const result = await api.submissions.create(content.id, file);
      setSuccess(result);
    } catch (err: any) { setError(err.message || 'Erro ao submeter'); }
    finally { setSubmitting(false); }
  };

  return (
    <>
      <div className="fixed bottom-6 right-6 z-40">
        <button onClick={() => { setShow(true); setFile(null); setSuccess(null); setError(''); }} className="btn-primary shadow-lg px-6 py-3">
          Submeter Trabalho
        </button>
      </div>

      {show && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShow(false)}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            {success ? (
              <div className="p-8 text-center">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-3xl">✅</span>
                </div>
                <h2 className="text-xl font-bold mb-2">Submissão Efetuada!</h2>
                <p className="text-gray-500 mb-6">O seu trabalho foi submetido com sucesso.</p>
                <div className="bg-gray-50 rounded-xl p-4 mb-6 text-left space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Conteúdo:</span>
                    <span className="font-medium">{success.submission.content?.title}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Ficheiro:</span>
                    <span className="font-medium">{file?.name || success.submission.files?.[0]?.originalName}</span>
                  </div>
                  <div className="pt-2 border-t border-gray-200">
                    <p className="text-[10px] text-gray-400 mb-1">Hash de verificação:</p>
                    <code className="text-[10px] bg-white p-1.5 rounded block break-all font-mono text-gray-600">{success.receiptHash}</code>
                  </div>
                </div>
                <button onClick={() => setShow(false)} className="btn-primary w-full">Fechar</button>
              </div>
            ) : (
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-bold">Submeter Trabalho</h2>
                  <button onClick={() => setShow(false)} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
                </div>
                <p className="text-sm text-gray-500 mb-4">Conteúdo: <strong>{content.title}</strong></p>
                {error && <div className="bg-red-50 text-red-700 p-3 rounded-lg mb-4 text-sm">{error}</div>}
                <div
                  ref={dropRef}
                  onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${dragOver ? 'border-primary-500 bg-primary-50' : file ? 'border-green-300 bg-green-50' : 'border-gray-200 hover:border-primary-300'}`}
                >
                  <input ref={fileInputRef} type="file" accept=".pdf,.docx,.pptx,.zip" className="hidden"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileSelect(f); }} />
                  {file ? (
                    <div className="space-y-2">
                      <div className="text-4xl">{getFileIcon(file.type)}</div>
                      <p className="font-medium">{file.name}</p>
                      <p className="text-sm text-gray-500">{formatSize(file.size)}</p>
                      <button onClick={(e) => { e.stopPropagation(); setFile(null); }} className="text-xs text-red-500">Remover</button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="text-4xl">📤</div>
                      <p className="font-medium text-gray-700">Arraste o seu ficheiro aqui</p>
                      <p className="text-sm text-gray-400">ou clique para selecionar</p>
                      <div className="flex items-center justify-center gap-2 mt-3">
                        <span className="badge badge-blue text-[10px]">PDF</span>
                        <span className="badge badge-blue text-[10px]">DOCX</span>
                        <span className="badge badge-blue text-[10px]">PPTX</span>
                        <span className="badge badge-blue text-[10px]">ZIP</span>
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex gap-3 mt-6">
                  <button onClick={() => setShow(false)} className="btn-secondary flex-1">Cancelar</button>
                  <button onClick={handleSubmit} disabled={!file || submitting} className="btn-primary flex-1">
                    {submitting ? <span className="flex items-center justify-center gap-2"><span className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" /> A submeter...</span> : 'Submeter'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
