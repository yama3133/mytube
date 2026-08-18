'use client';

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { Dictionary } from '@/lib/i18n';

export function UploadForm({ dict }: { dict: Dictionary }) {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!file || !title) return;
    setError(null);
    setProgress(0);

    try {
      const extension = file.name.includes('.') ? file.name.split('.').pop()! : 'mp4';
      const presignRes = await fetch('/api/videos/presign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, titleEn, extension, contentType: file.type || 'video/mp4' }),
      });
      if (!presignRes.ok) throw new Error(dict.presignError);
      const { videoId, uploadUrl } = await presignRes.json();

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', uploadUrl);
        xhr.setRequestHeader('Content-Type', file.type || 'video/mp4');
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
        };
        xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`${dict.uploadFailedError}: ${xhr.status}`)));
        xhr.onerror = () => reject(new Error(dict.uploadNetworkError));
        xhr.send(file);
      });

      router.push(`/watch/${videoId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setProgress(null);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="upload-form">
      <label>
        {dict.titleLabel}
        <input value={title} onChange={(e) => setTitle(e.target.value)} required />
      </label>
      <label>
        {dict.titleEnLabel}
        <input value={titleEn} onChange={(e) => setTitleEn(e.target.value)} />
      </label>
      <label>
        {dict.fileLabel}
        <input type="file" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} required />
      </label>
      <button type="submit" className="button" disabled={progress !== null && progress < 100}>
        {dict.upload}
      </button>
      {progress !== null && <progress value={progress} max={100} />}
      {error && <p className="error">{error}</p>}
    </form>
  );
}
