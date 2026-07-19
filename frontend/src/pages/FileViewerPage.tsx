import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../lib/api';

export default function FileViewerPage() {
  const { id } = useParams<{ id: string }>();
  const [file, setFile] = useState<any>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    const token = localStorage.getItem('token');
    fetch(`/api/files/view/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Ficheiro não encontrado');
        const contentType = res.headers.get('content-type');
        return res.blob().then((blob) => ({ contentType, blob }));
      })
      .then(({ contentType, blob }) => {
        const url = URL.createObjectURL(blob);
        setBlobUrl(url);
        setFile({ contentType });
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });

    return () => { if (blobUrl) URL.revokeObjectURL(blobUrl); };
  }, [id]);

  if (loading) return <div className="flex items-center justify-center h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" /></div>;
  if (error) return <div className="text-center py-16 text-red-500">{error}</div>;

  const downloadUrl = `/api/files/download/${id}`;

  return (
    <div className="min-h-screen bg-gray-900">
      <header className="bg-gray-800 border-b border-gray-700 sticky top-0 z-10">
        <div className="max-w-full mx-auto px-4 h-14 flex items-center justify-between">
          <Link to={-1 as any} className="text-sm text-gray-400 hover:text-white mr-4">← Voltar</Link>
          <div className="flex items-center gap-3">
            <a href={downloadUrl} className="text-sm bg-primary-600 text-white px-4 py-1.5 rounded-lg hover:bg-primary-700">
              Descarregar
            </a>
          </div>
        </div>
      </header>

      <main className="flex items-center justify-center" style={{ height: 'calc(100vh - 56px)' }}>
        {file?.contentType?.includes('pdf') && blobUrl ? (
          <iframe
            src={`${blobUrl}#toolbar=0`}
            className="w-full h-full border-0"
            title="PDF Viewer"
          />
        ) : file?.contentType?.includes('presentation') ? (
          <div className="text-center text-white p-8">
            <div className="text-6xl mb-4">📊</div>
            <p className="text-lg mb-4">Visualização de PPTX não disponível no browser</p>
            <a href={downloadUrl} className="btn-primary inline-block">Descarregar Apresentação</a>
          </div>
        ) : file?.contentType?.includes('image') && blobUrl ? (
          <img src={blobUrl} alt="File preview" className="max-w-full max-h-full object-contain" />
        ) : (
          <div className="text-center text-white p-8">
            <div className="text-6xl mb-4">📎</div>
            <p className="text-lg mb-4">Preview não disponível para este tipo de ficheiro</p>
            <a href={downloadUrl} className="btn-primary inline-block">Descarregar Ficheiro</a>
          </div>
        )}
      </main>
    </div>
  );
}
