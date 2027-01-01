import type {
  PublicPortfolioData,
  StreakStatusData,
  UserProfile,
} from '@codearena/shared-types';
import type { UpdateProfileFormValues } from '@codearena/validation';
import { Controller, type Control, type FieldErrors } from 'react-hook-form';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../theme/tokens';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Icon } from '../ui/Icons';
import { Input } from '../ui/Input';
import {
  AchievementsGridCard,
  ActivityHeatmapCard,
  AvatarRing,
  DifficultyBreakdownCard,
  EloSparkline,
  HandleClaimCard,
  LanguagePills,
  SubtleSignOutButton,
} from './ProfileVisuals';

interface StudentProfileViewProps {
  user: UserProfile;
  portfolio?: PublicPortfolioData;
  streak?: StreakStatusData;
  isDesktop: boolean;
  control: Control<UpdateProfileFormValues>;
  errors: FieldErrors<UpdateProfileFormValues>;
  isSubmitting: boolean;
  statusMsg: string | null;
  errorMsg: string | null;
  onSave: () => void;
  onHandleUpdated: (updated: UserProfile, msg: string) => void;
  onLogout: () => void;
  onOpenPortfolio: () => void;
  onCopyShareLink: () => void;
}

export function StudentProfileView({
  user,
  portfolio,
  streak,
  isDesktop,
  control,
  errors,
  isSubmitting,
  statusMsg,
  errorMsg,
  onSave,
  onHandleUpdated,
  onLogout,
  onOpenPortfolio,
  onCopyShareLink,
}: StudentProfileViewProps) {
  const isVerified = user.emailVerified ?? Boolean(user.emailVerifiedAt);
  const rating = portfolio?.rating ?? user.rating ?? 1200;
  const maxRating = portfolio?.maxRating ?? user.maxRating ?? rating;
  const rankTitle = portfolio?.rankTitle ?? 'Pupil';
  const stats = portfolio?.stats;

  return (
    <View style={styles.root}>
      {/* Top Hero Identity Card */}
      <Card style={styles.heroCard}>
        <View style={[styles.heroInner, isDesktop && styles.heroInnerDesktop]}>
          <View style={styles.heroIdentity}>
            <AvatarRing name={user.name} avatarUrl={user.avatarUrl} size={64} accent="emerald" />
            <View style={styles.heroTextCol}>
              <View style={styles.nameRow}>
                <Text style={styles.heroName} numberOfLines={1}>
                  {user.name}
                </Text>
                <Badge label={rankTitle} tone="warning" size="sm" />
              </View>
              <View style={styles.emailRow}>
                <Text style={styles.emailText} numberOfLines={1}>
                  {user.email}
                </Text>
                {isVerified ? (
                  <View style={styles.verifiedPill}>
                    <Icon name="checkCircle" size={11} color={colors.success} />
                    <Text style={styles.verifiedText}>Verified</Text>
                  </View>
                ) : null}
              </View>
              <View style={styles.ratingRow}>
                <View style={styles.ratingNumbers}>
                  <Text style={styles.ratingValue}>{rating}</Text>
                  <Text style={styles.ratingLabel}>ELO</Text>
                  <Text style={styles.peakText}>Peak: {maxRating}</Text>
                </View>
                <EloSparkline
                  rating={rating}
                  ratingHistory={portfolio?.ratingHistory ?? []}
                  width={104}
                  height={28}
                />
                {streak ? (
                  <View style={styles.xpPill}>
                    <Icon name="bolt" size={12} color={colors.warning} />
                    <Text style={styles.xpText}>{streak.xp} XP</Text>
                  </View>
                ) : null}
              </View>
            </View>
          </View>

          <View style={[styles.heroActions, !isDesktop && styles.heroActionsMobile]}>
            <Button
              label="Open Public Portfolio"
              variant="secondary"
              size="sm"
              onPress={onOpenPortfolio}
            />
            <Button
              label="Copy Share Link"
              variant="secondary"
              size="sm"
              onPress={onCopyShareLink}
            />
          </View>
        </View>
      </Card>

      {/* Main 2-Column Bento */}
      <View style={[styles.grid, isDesktop && styles.gridDesktop]}>
        {/* Left Column: Account Details */}
        <View style={isDesktop ? styles.leftCol : styles.fullCol}>
          <Card style={styles.formCard}>
            <View style={styles.cardHeaderRow}>
              <Icon name="user" size={14} color={colors.textSecondary} />
              <Text style={styles.sectionTitle}>Account Details</Text>
            </View>

            {statusMsg ? (
              <View style={styles.successBanner}>
                <Text style={styles.successText}>{statusMsg}</Text>
              </View>
            ) : null}
            {errorMsg ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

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

            <HandleClaimCard user={user} onHandleUpdated={onHandleUpdated} />

            <Controller
              control={control}
              name="bio"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Bio"
                  placeholder="Tell others about your coding journey"
                  multiline
                  numberOfLines={3}
                  value={value ?? ''}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={errors.bio?.message}
                  style={styles.bioInput}
                />
              )}
            />

            <Controller
              control={control}
              name="githubUrl"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="GitHub URL"
                  placeholder="https://github.com/username"
                  autoCapitalize="none"
                  keyboardType="url"
                  value={value ?? ''}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={errors.githubUrl?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="linkedinUrl"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="LinkedIn URL"
                  placeholder="https://linkedin.com/in/username"
                  autoCapitalize="none"
                  keyboardType="url"
                  value={value ?? ''}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={errors.linkedinUrl?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="preferredLanguage"
              render={({ field: { onChange, value } }) => (
                <LanguagePills value={value} onChange={onChange} />
              )}
            />

            <View style={styles.formActions}>
              <Button label="Save Profile" onPress={onSave} loading={isSubmitting} />
              <SubtleSignOutButton label="Sign Out" onPress={onLogout} />
            </View>
          </Card>
        </View>

        {/* Right Column: Developer Proof Bento */}
        <View style={[isDesktop ? styles.rightCol : styles.fullCol, styles.proofStack]}>
          <ActivityHeatmapCard activity={portfolio?.activity ?? []} />

          <DifficultyBreakdownCard
            easy={stats?.easySolved ?? 0}
            medium={stats?.mediumSolved ?? 0}
            hard={stats?.hardSolved ?? 0}
            totalSolved={stats?.totalSolved ?? 0}
          />

          <AchievementsGridCard achievements={portfolio?.achievements ?? []} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 12,
  },
  heroCard: {
    padding: 18,
  },
  heroInner: {
    gap: spacing.md,
  },
  heroInnerDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flexShrink: 1,
  },
  heroTextCol: {
    gap: 4,
    flexShrink: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  heroName: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  emailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  emailText: {
    color: colors.textSecondary,
    fontSize: 12.5,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: 'rgba(34, 197, 94, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.28)',
  },
  verifiedText: {
    color: '#34D399',
    fontSize: 10.5,
    fontWeight: '600',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 4,
  },
  ratingNumbers: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
  },
  ratingValue: {
    color: colors.warning,
    fontSize: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  ratingLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  peakText: {
    color: colors.textMuted,
    fontSize: 12,
    marginLeft: 4,
    fontVariant: ['tabular-nums'],
  },
  xpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  xpText: {
    color: colors.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  heroActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 0,
  },
  heroActionsMobile: {
    flexWrap: 'wrap',
  },
  grid: {
    gap: 12,
  },
  gridDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  leftCol: {
    flex: 4,
  },
  rightCol: {
    flex: 6,
  },
  fullCol: {
    width: '100%',
  },
  proofStack: {
    gap: 12,
  },
  formCard: {
    gap: 12,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  bioInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  formActions: {
    gap: 8,
    marginTop: 4,
  },
  successBanner: {
    backgroundColor: 'rgba(34, 197, 94, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.32)',
    borderRadius: radius.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  successText: {
    color: '#34D399',
    fontSize: 12.5,
    fontWeight: '600',
  },
  errorBanner: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.32)',
    borderRadius: radius.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  errorText: {
    color: '#FCA5A5',
    fontSize: 12.5,
    fontWeight: '600',
  },
});
