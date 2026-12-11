'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getAdminToken } from '@/lib/apiClient';
import { AppSplashLoader } from '@/components/ui/AppStateViews';

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    router.replace(getAdminToken() ? '/dashboard' : '/login');
  }, [router]);

  return <AppSplashLoader message="Opening LSD Travels Console..." />;
}
