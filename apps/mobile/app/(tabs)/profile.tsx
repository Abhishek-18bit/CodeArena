import { ApiClientError } from '@codearena/api-client';
import { updateProfileSchema, type UpdateProfileInput } from '@codearena/validation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { Input } from '../../src/components/ui/Input';
import { Screen } from '../../src/components/ui/Screen';
import { apiClient } from '../../src/lib/api';
import { useAuthStore } from '../../src/stores/auth.store';
import { colors, spacing } from '../../src/theme/tokens';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, refreshToken, updateUser, clearSession } = useAuthStore();
  const queryClient = useQueryClient();
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: portfolioRes } = useQuery({
    queryKey: ['my-portfolio', user?.id],
    queryFn: () => apiClient.users.getPortfolio(user!.id),
    enabled: Boolean(user?.id),
  });
  const portfolio = portfolioRes?.data;

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      name: user?.name ?? '',
      bio: user?.bio ?? '',
    },
  });

  async function onSave(values: UpdateProfileInput) {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const response = await apiClient.users.updateMe(values);
      await updateUser(response.data);
      setStatusMsg('Profile updated');
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Failed to update profile');
      }
    }
  }

  async function onLogout() {
    try {
      await apiClient.auth.logout({ refreshToken: refreshToken ?? undefined });
    } catch {
      // Clear local session even if server logout fails
    } finally {
      queryClient.clear();
      await clearSession();
    }
  }

  function handleCopyPortfolioLink() {
    if (!user?.id) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.navigator?.clipboard) {
      const shareUrl = `${window.location.origin}/u/${user.id}`;
      void window.navigator.clipboard.writeText(shareUrl);
      setStatusMsg(`Copied portfolio link: ${shareUrl}`);
    } else {
      router.push(`/u/${user.id}` as never);
    }
  }

  return (
    <Screen scroll>
      {portfolio ? (
        <Card>
          <View style={styles.eloHeader}>
            <View>
              <Text style={styles.eloLabel}>Contest ELO Rating</Text>
              <Text style={styles.eloScore}>{portfolio.rating}</Text>
              <Text style={styles.email}>Peak: {portfolio.maxRating}</Text>
            </View>
            <Badge label={portfolio.rankTitle} tone="warning" />
          </View>
          <View style={styles.eloActions}>
            <View style={{ flex: 1 }}>
              <Button
                label="Open Public Portfolio"
                variant="secondary"
                onPress={() => router.push(`/u/${user!.id}` as never)}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label="Copy Share Link"
                variant="secondary"
                onPress={handleCopyPortfolioLink}
              />
            </View>
          </View>
        </Card>
      ) : null}

      <Card>
        <Text style={styles.email}>{user?.email}</Text>

        {statusMsg ? <Text style={styles.success}>{statusMsg}</Text> : null}
        {errorMsg ? <Text style={styles.error}>{errorMsg}</Text> : null}

        <Controller
          control={control}
          name="name"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Full Name"
              value={value ?? ''}
              onBlur={onBlur}
              onChangeText={onChange}
              error={errors.name?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="bio"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Bio"
              placeholder="Tell us about your coding journey"
              multiline
              value={value ?? ''}
              onBlur={onBlur}
              onChangeText={onChange}
              error={errors.bio?.message}
            />
          )}
        />

        <Button label="Save Profile" onPress={handleSubmit(onSave)} loading={isSubmitting} />
      </Card>

      <Button label="Sign Out" variant="danger" onPress={onLogout} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  eloHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eloLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  eloScore: {
    color: colors.warning,
    fontSize: 28,
    fontWeight: '800',
  },
  eloActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  email: {
    color: colors.textMuted,
    fontSize: 13,
  },
  success: {
    color: colors.success,
    fontSize: 13,
    fontWeight: '600',
  },
  error: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '600',
  },
});
