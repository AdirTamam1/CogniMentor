import React from 'react';
import { Redirect, useRootNavigationState } from 'expo-router';
import LoadingScreen from '../controllers/LoadingScreen';

export default function Index() {
  const rootNavigationState = useRootNavigationState();

  if (!rootNavigationState?.key) {
    return <LoadingScreen message="Loading..." />;
  }

  return <Redirect href="/login" />;
}
