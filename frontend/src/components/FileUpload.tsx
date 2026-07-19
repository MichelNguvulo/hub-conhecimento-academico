import { useState, useRef } from 'react';
import { api } from '../lib/api';

interface FileUploadProps {
  sessionId: string;
  onUploadComplete: () => void;
}

export default function FileUpload({ sessionId, onUploadComplete }: FileUploadProps) {
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState('OUTRO');
  const [mandatory, setMandatory] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleUpload = async () => {
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      await api.files.upload(sessionId, file, category, mandatory);
      setFile(null);
      if (inputRef.current) inputRef.current.value = '';
      onUploadComplete();
    } catch (err: any) {
      setError(err.message || 'Erro ao fazer upload');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-3 bg-gray-50 rounded-lg p-4">
      <p className="text-sm font-medium text-gray-700 flex items-center gap-2">
        <span>📎</span> Publicar Material de Apoio
      </p>
      <div
        className={`border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition-colors ${file ? 'border-primary-400 bg-primary-50' : 'border-gray-300 hover:border-primary-400 hover:bg-gray-100'}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
        onDrop={(e) => { e.preventDefault(); e.stopPropagation(); const f = e.dataTransfer.files?.[0]; if (f) setFile(f); }}
      >
        {file ? (
          <div className="flex items-center justify-center gap-2">
            <span className="text-lg">📄</span>
            <span className="text-sm font-medium text-primary-700">{file.name}</span>
            <span className="text-xs text-gray-400">({(file.size / 1024).toFixed(0)} KB)</span>
          </div>
        ) : (
          <div>
            <p className="text-sm text-gray-500">Arraste um ficheiro ou clique para selecionar</p>
            <p className="text-xs text-gray-400 mt-1">PDF, PPTX, DOCX, ZIP, JPG, PNG, WebP — máx. 50MB</p>
          </div>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.pptx,.docx,.zip,.jpg,.jpeg,.png,.webp"
        onChange={(e) => setFile(e.target.files?.[0] || null)}
        className="hidden"
      />
      <div className="flex items-center gap-3">
        <select className="input text-sm w-48" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="APOIO_OBRIGATORIO">Apoio Obrigatório</option>
          <option value="APOIO_OPCIONAL">Apoio Opcional</option>
          <option value="MATERIAL_AULA">Material de Aula</option>
          <option value="TRABALHO">Trabalho</option>
          <option value="OUTRO">Outro</option>
        </select>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={mandatory} onChange={(e) => setMandatory(e.target.checked)} className="rounded" />
          Obrigatório
        </label>
      </div>
      {error && <p className="text-xs text-red-500">{error}</p>}
      <div className="flex gap-2">
        <button onClick={handleUpload} disabled={!file || uploading} className="btn-primary text-sm flex items-center gap-1.5">
          {uploading ? (
            <>
              <span className="animate-spin">⏳</span> A enviar...
            </>
          ) : (
            <>
              <span>📤</span> Enviar Ficheiro
            </>
          )}
        </button>
      </div>
    </div>
  );
}
