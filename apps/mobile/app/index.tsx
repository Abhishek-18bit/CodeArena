import { Redirect } from 'expo-router';
import { LandingShowcase } from '../src/components/landing/LandingShowcase';
import { useAuthStore } from '../src/stores/auth.store';

export default function IndexRoute() {
  const accessToken = useAuthStore((state) => state.accessToken);
  if (accessToken) {
    return <Redirect href="/(tabs)" />;
  }
  return <LandingShowcase />;
}
