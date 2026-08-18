'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function DeleteVideoButton({
  videoId,
  confirmLabel,
  className,
  redirectTo,
  children,
}: {
  videoId: string;
  confirmLabel: string;
  className: string;
  redirectTo?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleDelete(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (!window.confirm(confirmLabel)) return;
    setPending(true);
    const res = await fetch(`/api/videos/${videoId}`, { method: 'DELETE' });
    if (!res.ok) {
      setPending(false);
      window.alert(`Delete failed: ${res.status}`);
      return;
    }
    if (redirectTo) {
      router.push(redirectTo);
    } else {
      router.refresh();
    }
  }

  return (
    <button className={className} onClick={handleDelete} disabled={pending} aria-label="delete">
      {children}
    </button>
  );
}
