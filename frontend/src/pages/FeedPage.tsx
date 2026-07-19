import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import ProgressBar from '../components/ProgressBar';

const CATEGORY_COLORS: Record<string, string> = {
  'Teoria': 'badge-blue',
  'Prática': 'badge-green',
  'Laboratório': 'badge-purple',
  'Projeto': 'badge-orange',
};

export default function FeedPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [contents, setContents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ disciplineId: '', category: '', search: '' });
  const [disciplines, setDisciplines] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 0 });
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());

  useEffect(() => {
    api.disciplines.list().then(setDisciplines).catch(() => {});
  }, []);

  const fetchContents = () => {
    const params: Record<string, string> = { page: String(page), limit: '12' };
    if (filters.disciplineId) params.disciplineId = filters.disciplineId;
    if (filters.category) params.category = filters.category;
    if (filters.search) params.search = filters.search;

    api.contents.list(params)
      .then((res) => { setContents(res.data); setPagination(res.pagination); setLastUpdate(new Date()); })
      .catch(() => setContents([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setLoading(true);
    fetchContents();
  }, [filters, page]);

  useEffect(() => {
    const interval = setInterval(() => {
      const params: Record<string, string> = { page: String(page), limit: '12' };
      if (filters.disciplineId) params.disciplineId = filters.disciplineId;
      if (filters.category) params.category = filters.category;
      if (filters.search) params.search = filters.search;
      api.contents.list(params)
        .then((res) => { setContents(res.data); setPagination(res.pagination); setLastUpdate(new Date()); })
        .catch(() => {});
    }, 5000);
    return () => clearInterval(interval);
  }, [filters, page]);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="text-xl font-bold text-primary-700">Hub de Conhecimento Académico</Link>
          <nav className="flex items-center gap-4">
            <Link to="/dashboard" className="text-sm text-gray-600 hover:text-primary-600">Dashboard</Link>
            {(user?.role === 'DOCENTE' || user?.role === 'ADMIN') && (
              <>
                <Link to="/teacher" className="text-sm text-gray-600 hover:text-primary-600">Painel Docente</Link>
                <Link to="/create" className="btn-primary text-sm">+ Publicar Conteúdo</Link>
              </>
            )}
            {user?.role === 'ADMIN' && (
              <Link to="/enrollments" className="text-sm text-gray-600 hover:text-primary-600">Inscrições</Link>
            )}
            <Link to="/submissions" className="text-sm text-gray-600 hover:text-primary-600">Submissões</Link>
            <div className="flex items-center gap-2 ml-4 pl-4 border-l">
              <span className="text-xs text-gray-500">{user?.name}</span>
              <span className="badge badge-blue text-[10px]">{user?.role}</span>
              <button onClick={logout} className="text-xs text-red-500 hover:text-red-700">Sair</button>
            </div>
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Conteúdos</h1>
            <p className="text-gray-500 mt-1">Explore os materiais disponíveis</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-gray-400">Atualizado {lastUpdate.toLocaleTimeString('pt-PT')}</span>
            <button onClick={fetchContents} className="text-xs text-gray-500 hover:text-primary-600 px-2 py-1 rounded hover:bg-gray-100">
              🔄 Atualizar
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <input
            type="text"
            placeholder="Pesquisar..."
            className="input flex-1"
            value={filters.search}
            onChange={(e) => { setFilters({ ...filters, search: e.target.value }); setPage(1); }}
          />
          <select
            className="input w-full sm:w-48"
            value={filters.disciplineId}
            onChange={(e) => { setFilters({ ...filters, disciplineId: e.target.value }); setPage(1); }}
          >
            <option value="">Todas as disciplinas</option>
            {disciplines.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <select
            className="input w-full sm:w-40"
            value={filters.category}
            onChange={(e) => { setFilters({ ...filters, category: e.target.value }); setPage(1); }}
          >
            <option value="">Todas categorias</option>
            <option value="Teoria">Teoria</option>
            <option value="Prática">Prática</option>
            <option value="Laboratório">Laboratório</option>
            <option value="Projeto">Projeto</option>
          </select>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="card p-6 animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-3/4 mb-3" />
                <div className="h-3 bg-gray-200 rounded w-full mb-2" />
                <div className="h-3 bg-gray-200 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : contents.length === 0 ? (
          <div className="text-center py-16 text-gray-500">
            <p className="text-lg">Nenhum conteúdo encontrado</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {contents.map((content) => (
              <Link key={content.id} to={`/content/${content.id}`} className="card p-6 hover:scale-[1.01]">
                <div className="flex items-start justify-between mb-3">
                  <span className={`badge ${CATEGORY_COLORS[content.category] || 'badge-blue'}`}>
                    {content.category}
                  </span>
                  <span className="text-xs text-gray-400">{content._count.sessions} sessões</span>
                </div>
                <h3 className="font-semibold text-gray-900 mb-2 line-clamp-2">{content.title}</h3>
                {content.description && (
                  <p className="text-sm text-gray-500 mb-3 line-clamp-2">{content.description}</p>
                )}
                <div className="flex items-center gap-2 text-xs text-gray-400 mb-3">
                  <span>{content.discipline?.name}</span>
                  <span>·</span>
                  <span>{content.author?.name}</span>
                </div>
                {content.tags && JSON.parse(content.tags).length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {JSON.parse(content.tags).slice(0, 3).map((tag: string) => (
                      <span key={tag} className="text-[10px] bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">{tag}</span>
                    ))}
                  </div>
                )}
              </Link>
            ))}
          </div>
        )}

        {pagination.pages > 1 && (
          <div className="flex justify-center gap-2 mt-8">
            {Array.from({ length: pagination.pages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                onClick={() => setPage(p)}
                className={`px-3 py-1 rounded-lg text-sm ${p === page ? 'bg-primary-600 text-white' : 'bg-white border hover:bg-gray-50'}`}
              >
                {p}
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
