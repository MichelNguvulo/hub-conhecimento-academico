import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import ProgressBar from '../components/ProgressBar';

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const [dashboard, setDashboard] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.progress.dashboard()
      .then(setDashboard)
      .catch(() => setDashboard({ totalContents: 0, aggregatePercentage: 0, contents: [] }))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex items-center justify-center h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" /></div>;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="text-xl font-bold text-primary-700">Hub de Conhecimento Académico</Link>
          <nav className="flex items-center gap-4">
            <Link to="/" className="text-sm text-gray-600 hover:text-primary-600">Feed</Link>
            <div className="flex items-center gap-2 ml-4 pl-4 border-l">
              <span className="text-xs text-gray-500">{user?.name}</span>
              <button onClick={logout} className="text-xs text-red-500 hover:text-red-700">Sair</button>
            </div>
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-500 mt-1">O seu progresso global</p>
        </div>

        <div className="card p-8 mb-8">
          <div className="text-center mb-6">
            <div className="text-5xl font-bold text-primary-600 mb-2">{dashboard?.aggregatePercentage || 0}%</div>
            <p className="text-gray-500">Progresso Agregado</p>
          </div>
          <ProgressBar percentage={dashboard?.aggregatePercentage || 0} size="lg" />
          <p className="text-center text-sm text-gray-400 mt-3">
            {dashboard?.totalContents || 0} conteúdos em curso
          </p>
        </div>

        {dashboard?.contents?.length > 0 && (
          <>
            <h2 className="text-lg font-semibold mb-4">Conteúdos em Curso</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {dashboard.contents.map((item: any) => (
                <Link key={item.contentId} to={`/content/${item.contentId}`} className="card p-5 hover:scale-[1.01]">
                  <div className="flex items-start justify-between mb-3">
                    <span className="badge badge-blue">{item.category}</span>
                    <span className="text-2xl font-bold text-primary-600">{item.percentage}%</span>
                  </div>
                  <h3 className="font-semibold mb-1">{item.title}</h3>
                  <p className="text-xs text-gray-400 mb-3">{item.discipline?.name}</p>
                  <ProgressBar percentage={item.percentage} />
                  <p className="text-xs text-gray-400 mt-2">{item.completedSessions}/{item.totalSessions} sessões</p>
                </Link>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
