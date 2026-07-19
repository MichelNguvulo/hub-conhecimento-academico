import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import FileUpload from '../components/FileUpload';

function getFileIcon(mime: string) {
  if (mime?.includes('pdf')) return '📄';
  if (mime?.includes('word') || mime?.includes('docx')) return '📝';
  if (mime?.includes('presentation') || mime?.includes('pptx')) return '📊';
  if (mime?.includes('zip')) return '📦';
  return '📎';
}

export default function CreateContentPage() {
  const { user } = useAuth();
  const [disciplines, setDisciplines] = useState<any[]>([]);
  const [form, setForm] = useState({ title: '', description: '', category: 'Teoria', disciplineId: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [createdContent, setCreatedContent] = useState<any>(null);

  useEffect(() => {
    api.disciplines.list().then(setDisciplines).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const content = await api.contents.create({ ...form, tags: [] });
      setCreatedContent(content);
    } catch (err: any) {
      setError(err.message || 'Erro ao criar conteúdo');
    } finally {
      setLoading(false);
    }
  };

  if (user?.role === 'ALUNO') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500 mb-4">Sem permissão para publicar conteúdos</p>
          <Link to="/" className="btn-primary">Voltar ao Feed</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center">
          <Link to="/" className="text-sm text-gray-500 hover:text-primary-600 mr-4">← Voltar</Link>
          <h1 className="text-lg font-semibold">
            {createdContent ? 'Gerir Conteúdo' : 'Publicar Conteúdo'}
          </h1>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        {!createdContent ? (
          <div className="card p-8">
            {error && <div className="bg-red-50 text-red-700 p-3 rounded-lg mb-4 text-sm">{error}</div>}
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="label">Título *</label>
                <input type="text" className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required minLength={3} />
              </div>
              <div>
                <label className="label">Descrição</label>
                <textarea className="input" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Categoria *</label>
                  <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    <option value="Teoria">Teoria</option>
                    <option value="Prática">Prática</option>
                    <option value="Laboratório">Laboratório</option>
                    <option value="Projeto">Projeto</option>
                  </select>
                </div>
                <div>
                  <label className="label">Disciplina *</label>
                  <select className="input" value={form.disciplineId} onChange={(e) => setForm({ ...form, disciplineId: e.target.value })} required>
                    <option value="">Selecionar...</option>
                    {disciplines.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <button type="submit" className="btn-primary w-full" disabled={loading}>
                {loading ? 'A criar...' : 'Publicar Conteúdo'}
              </button>
            </form>
          </div>
        ) : (
          <ContentManager content={createdContent} />
        )}
      </main>
    </div>
  );
}

function ContentManager({ content: initialContent }: { content: any }) {
  const [content, setContent] = useState(initialContent);
  const [newSessionTitle, setNewSessionTitle] = useState('');
  const [newSessionDesc, setNewSessionDesc] = useState('');
  const [creatingSession, setCreatingSession] = useState(false);

  const reloadContent = () => {
    api.contents.get(content.id).then(setContent);
  };

  useEffect(() => { reloadContent(); }, []);

  const handleCreateSession = async () => {
    if (!newSessionTitle.trim()) return;
    setCreatingSession(true);
    try {
      const order = (content.sessions?.length || 0) + 1;
      await api.sessions.create(content.discipline.id, {
        contentId: content.id,
        title: newSessionTitle,
        description: newSessionDesc || undefined,
        order,
      });
      setNewSessionTitle('');
      setNewSessionDesc('');
      reloadContent();
    } catch (err: any) { alert(err.message); }
    finally { setCreatingSession(false); }
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (!confirm('Eliminar esta sessão e todos os seus ficheiros?')) return;
    try { await api.sessions.delete(sessionId); reloadContent(); } catch (err: any) { alert(err.message); }
  };

  const handleToggleVisibility = async (fileId: string, currentVisible: boolean) => {
    try { await api.files.toggleVisibility(fileId, !currentVisible); reloadContent(); } catch (err: any) { alert(err.message); }
  };

  const handleDeleteFile = async (fileId: string) => {
    if (!confirm('Eliminar este ficheiro?')) return;
    try { await api.files.remove(fileId); reloadContent(); } catch (err: any) { alert(err.message); }
  };

  const handleTogglePublish = async () => {
    try {
      const newStatus = content.status === 'PUBLICADO' ? 'RASCUNHO' : 'PUBLICADO';
      await api.contents.update(content.id, { status: newStatus });
      reloadContent();
    } catch (err: any) { alert(err.message); }
  };

  return (
    <div className="space-y-6">
      <div className="card p-6">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="badge badge-blue">{content.category}</span>
              <span className={`badge ${content.status === 'PUBLICADO' ? 'badge-green' : 'bg-yellow-100 text-yellow-800'}`}>
                {content.status === 'PUBLICADO' ? 'Publicado' : 'Rascunho'}
              </span>
            </div>
            <h2 className="text-2xl font-bold">{content.title}</h2>
            {content.description && <p className="text-gray-600 mt-2">{content.description}</p>}
            <div className="flex items-center gap-4 text-sm text-gray-500 mt-2">
              <span>Disciplina: <strong>{content.discipline?.name}</strong></span>
              <span>Autor: <strong>{content.author?.name}</strong></span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleTogglePublish}
              className={`text-sm font-medium px-4 py-2 rounded-lg transition-colors ${content.status === 'PUBLICADO' ? 'bg-yellow-100 text-yellow-800 hover:bg-yellow-200' : 'bg-green-600 text-white hover:bg-green-700'}`}
            >
              {content.status === 'PUBLICADO' ? '📤 Ocultar do Feed' : '✅ Publicar no Feed'}
            </button>
            <Link to={`/content/${content.id}`} className="btn-secondary text-sm">Ver Conteúdo</Link>
          </div>
        </div>
      </div>

      <div className="card p-6">
        <h3 className="text-lg font-semibold mb-2">Módulos / Sessões</h3>
        <p className="text-xs text-gray-400 mb-4">Crie secções temáticas para organizar o material (ex: "Semana 1", "Capítulo I")</p>

        <div className="flex gap-2 mb-4">
          <input
            value={newSessionTitle}
            onChange={(e) => setNewSessionTitle(e.target.value)}
            placeholder="Título (ex: Semana 1, Capítulo I)"
            className="input flex-1 text-sm"
            onKeyDown={(e) => e.key === 'Enter' && handleCreateSession()}
          />
          <input
            value={newSessionDesc}
            onChange={(e) => setNewSessionDesc(e.target.value)}
            placeholder="Descrição (opcional)"
            className="input flex-1 text-sm"
            onKeyDown={(e) => e.key === 'Enter' && handleCreateSession()}
          />
          <button
            onClick={handleCreateSession}
            disabled={creatingSession || !newSessionTitle.trim()}
            className="btn-primary text-sm whitespace-nowrap"
          >
            {creatingSession ? '...' : '+ Criar'}
          </button>
        </div>

        {content.sessions?.length > 0 ? (
          <div className="space-y-4">
            {content.sessions.sort((a: any, b: any) => a.order - b.order).map((session: any) => (
              <SessionManager
                key={session.id}
                session={session}
                onDelete={() => handleDeleteSession(session.id)}
                onToggleVisibility={handleToggleVisibility}
                onDeleteFile={handleDeleteFile}
                onReload={reloadContent}
              />
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500 text-center py-4">Nenhuma sessão criada. Adicione a primeira acima.</p>
        )}
      </div>
    </div>
  );
}

function SessionManager({ session, onDelete, onToggleVisibility, onDeleteFile, onReload }: any) {
  const [showUpload, setShowUpload] = useState(false);
  const [showLinks, setShowLinks] = useState(false);
  const [links, setLinks] = useState<any[]>([]);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [addingLink, setAddingLink] = useState(false);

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
      onReload();
    } catch (err: any) { alert(err.message); }
    finally { setAddingLink(false); }
  };

  const handleDeleteLink = async (linkId: string) => {
    try { await api.links.remove(linkId); loadLinks(); onReload(); } catch (err: any) { alert(err.message); }
  };

  return (
    <div className="border border-gray-200 rounded-xl p-4 hover:shadow-sm transition-shadow">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400">#{session.order}</span>
          <h4 className="font-medium">{session.title}</h4>
          {session.supportFiles?.length > 0 && (
            <span className="text-xs text-gray-400">({session.supportFiles.length} ficheiro{session.supportFiles.length !== 1 ? 's' : ''})</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => { setShowUpload(!showUpload); setShowLinks(false); }}
            className={`flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg transition-colors ${showUpload ? 'bg-primary-100 text-primary-700 ring-2 ring-primary-300' : 'bg-primary-600 text-white hover:bg-primary-700 shadow-sm'}`}
          >
            <span>📎</span> Upload
          </button>
          <button
            onClick={() => { setShowLinks(!showLinks); setShowUpload(false); }}
            className={`flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg transition-colors ${showLinks ? 'bg-blue-100 text-blue-700 ring-2 ring-blue-300' : 'btn-secondary'}`}
          >
            <span>🔗</span> Link
          </button>
          <button onClick={onDelete} className="text-xs text-red-500 hover:text-red-700 px-2" title="Eliminar sessão">✕</button>
        </div>
      </div>

      {session.supportFiles?.length > 0 && (
        <div className="mb-3">
          <div className="flex flex-wrap gap-2">
            {session.supportFiles.map((file: any) => (
              <div key={file.id} className="flex items-center gap-1 text-xs bg-gray-50 hover:bg-gray-100 px-3 py-1.5 rounded-lg">
                <Link to={`/file/${file.id}`} className="flex items-center gap-1">
                  <span>{getFileIcon(file.mimeType)}</span>
                  <span className="truncate max-w-[150px]">{file.originalName}</span>
                </Link>
                {file.mandatory && <span className="text-red-500">*</span>}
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
              </div>
            ))}
          </div>
        </div>
      )}

      {session.links?.length > 0 && (
        <div className="mb-3">
          <div className="flex flex-wrap gap-2">
            {session.links.map((link: any) => (
              <a key={link.id} href={link.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs bg-blue-50 hover:bg-blue-100 text-blue-700 px-3 py-1.5 rounded-lg">
                🔗 <span className="truncate max-w-[150px]">{link.title}</span>
                <button onClick={(e) => { e.preventDefault(); handleDeleteLink(link.id); }} className="text-red-400 hover:text-red-600 ml-1">✕</button>
              </a>
            ))}
          </div>
        </div>
      )}

      {showUpload && (
        <div className="mt-3 pt-3 border-t border-gray-100">
          <FileUpload
            sessionId={session.id}
            onUploadComplete={() => { setShowUpload(false); onReload(); }}
          />
        </div>
      )}

      {showLinks && (
        <div className="mt-3 pt-3 border-t border-gray-100 space-y-3">
          <p className="text-xs font-medium text-gray-600">Adicionar Link Externo</p>
          <div className="flex gap-2">
            <input
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
              placeholder="Nome (ex: Vídeo Aula)"
              className="input flex-1 text-sm"
            />
            <input
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="URL (https://...)"
              className="input flex-1 text-sm"
            />
            <button onClick={() => setShowLinks(false)} className="btn-secondary text-sm">Fechar</button>
            <button
              onClick={handleAddLink}
              disabled={addingLink || !linkTitle.trim() || !linkUrl.trim()}
              className="btn-primary text-sm"
            >
              {addingLink ? '...' : 'Adicionar'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
