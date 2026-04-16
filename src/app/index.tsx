import React from 'react';
import { useRouter } from 'expo-router';
import LoadingScreen from '../controllers/LoadingScreen';

export default function Index() {
  const router = useRouter();

  React.useEffect(() => {
    router.replace('/login' as any);
  }, [router]);

  return <LoadingScreen message="Loading..." />;
}
