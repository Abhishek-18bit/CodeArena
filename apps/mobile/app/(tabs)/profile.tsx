import { ApiClientError } from '@codearena/api-client';
import type { UserProfile } from '@codearena/shared-types';
import { RoleName } from '@codearena/shared-types';
import {
  updateProfileSchema,
  type UpdateProfileFormValues,
} from '@codearena/validation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Linking, Platform, useWindowDimensions } from 'react-native';
import { StudentProfileView } from '../../src/components/profile/StudentProfileView';
import { TeacherProfileView } from '../../src/components/profile/TeacherProfileView';
import { Screen } from '../../src/components/ui/Screen';
import { apiClient } from '../../src/lib/api';
import { useAuthStore } from '../../src/stores/auth.store';

export default function ProfileScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;

  const { user, refreshToken, updateUser, clearSession } = useAuthStore();
  const queryClient = useQueryClient();
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isTeacher = Boolean(
    user?.roles.some(
      (r) =>
        r === RoleName.TEACHER ||
        r === RoleName.INSTITUTION_ADMIN ||
        r === RoleName.PLATFORM_ADMIN,
    ),
  );

  const { data: meRes } = useQuery({
    queryKey: ['my-profile', user?.id],
    queryFn: () => apiClient.users.getMe(),
    enabled: Boolean(user?.id),
  });

  const { data: portfolioRes } = useQuery({
    queryKey: ['my-portfolio', user?.id],
    queryFn: () => apiClient.users.getPortfolio(user!.id),
    enabled: Boolean(user?.id),
  });

  const { data: streakRes } = useQuery({
    queryKey: ['analytics-streak-status', user?.id],
    queryFn: () => apiClient.analytics.streakStatus(),
    enabled: Boolean(user?.id),
  });

  const { data: classroomsRes } = useQuery({
    queryKey: ['my-classrooms', user?.id],
    queryFn: () => apiClient.classrooms.listMine(),
    enabled: Boolean(user?.id) && isTeacher,
  });

  const activeUser = meRes?.data ?? user;
  const portfolio = portfolioRes?.data;
  const streak = streakRes?.data;
  const classrooms = classroomsRes?.data ?? [];

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<UpdateProfileFormValues>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      name: activeUser?.name ?? '',
      bio: activeUser?.bio ?? '',
      githubUrl: activeUser?.githubUrl ?? '',
      linkedinUrl: activeUser?.linkedinUrl ?? '',
      preferredLanguage: activeUser?.preferredLanguage ?? null,
    },
  });

  useEffect(() => {
    if (!activeUser) return;
    reset({
      name: activeUser.name ?? '',
      bio: activeUser.bio ?? '',
      githubUrl: activeUser.githubUrl ?? '',
      linkedinUrl: activeUser.linkedinUrl ?? '',
      preferredLanguage: activeUser.preferredLanguage ?? null,
    });
  }, [
    activeUser?.id,
    activeUser?.name,
    activeUser?.bio,
    activeUser?.githubUrl,
    activeUser?.linkedinUrl,
    activeUser?.preferredLanguage,
    reset,
  ]);

  const githubPreview = (watch('githubUrl') ?? activeUser?.githubUrl ?? '').trim();
  const linkedinPreview = (watch('linkedinUrl') ?? activeUser?.linkedinUrl ?? '').trim();

  async function onSave(values: UpdateProfileFormValues) {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const parsed = updateProfileSchema.parse(values);
      const response = await apiClient.users.updateMe(parsed);
      await updateUser(response.data);
      queryClient.setQueryData(['my-profile', user?.id], response);
      void queryClient.invalidateQueries({ queryKey: ['my-portfolio', user?.id] });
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

  async function onLogoutAll() {
    try {
      await apiClient.auth.logout({ allSessions: true });
    } catch {
      // Clear local session even if server logout fails
    } finally {
      queryClient.clear();
      await clearSession();
    }
  }

  function handleCopyUrl(url: string, label: string) {
    setErrorMsg(null);
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.navigator?.clipboard) {
      void window.navigator.clipboard.writeText(url);
      setStatusMsg(`Copied ${label}: ${url}`);
    } else {
      setStatusMsg(`${label}: ${url}`);
    }
  }

  async function onHandleUpdated(updated: UserProfile, msg: string) {
    setErrorMsg(null);
    await updateUser(updated);
    queryClient.setQueryData(['my-profile', user?.id], (prev: unknown) =>
      prev && typeof prev === 'object' ? { ...(prev as object), data: updated } : prev,
    );
    void queryClient.invalidateQueries({ queryKey: ['my-portfolio', user?.id] });
    setStatusMsg(msg);
  }

  function handleCopyPortfolioLink() {
    if (!activeUser?.id) return;
    const slug = activeUser.handle || activeUser.id;
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.navigator?.clipboard) {
      const shareUrl = `${window.location.origin}/u/${slug}`;
      void window.navigator.clipboard.writeText(shareUrl);
      setStatusMsg(`Copied portfolio link: ${shareUrl}`);
    } else {
      router.push(`/u/${slug}` as never);
    }
  }

  function handleOpenExternalUrl(url: string) {
    if (!/^https?:\/\//i.test(url)) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      void Linking.openURL(url);
    }
  }

  if (!activeUser) return null;

  return (
    <Screen scroll maxWidth={1080}>
      {isTeacher ? (
        <TeacherProfileView
          user={activeUser}
          portfolio={portfolio}
          streak={streak}
          classrooms={classrooms}
          isDesktop={isDesktop}
          control={control}
          errors={errors}
          isSubmitting={isSubmitting}
          statusMsg={statusMsg}
          errorMsg={errorMsg}
          onSave={handleSubmit(onSave)}
          onHandleUpdated={onHandleUpdated}
          onLogout={onLogout}
          onLogoutAll={onLogoutAll}
          onOpenPortfolio={() =>
            router.push(`/u/${activeUser.handle || activeUser.id}` as never)
          }
          onCopyShareLink={handleCopyPortfolioLink}
          onOpenTeacherStudio={() => router.push('/teacher' as never)}
          onOpenClassroom={(classroomId) => router.push(`/classrooms/${classroomId}` as never)}
          onOpenExternalUrl={handleOpenExternalUrl}
          onCopyUrl={handleCopyUrl}
          githubPreview={githubPreview}
          linkedinPreview={linkedinPreview}
        />
      ) : (
        <StudentProfileView
          user={activeUser}
          portfolio={portfolio}
          streak={streak}
          isDesktop={isDesktop}
          control={control}
          errors={errors}
          isSubmitting={isSubmitting}
          statusMsg={statusMsg}
          errorMsg={errorMsg}
          onSave={handleSubmit(onSave)}
          onHandleUpdated={onHandleUpdated}
          onLogout={onLogout}
          onOpenPortfolio={() =>
            router.push(`/u/${activeUser.handle || activeUser.id}` as never)
          }
          onCopyShareLink={handleCopyPortfolioLink}
        />
      )}
    </Screen>
  );
}
