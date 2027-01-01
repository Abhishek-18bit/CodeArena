import {
  RoleName,
  type ClassroomSummary,
  type PublicPortfolioData,
  type StreakStatusData,
  type UserProfile,
} from '@codearena/shared-types';
import type { UpdateProfileFormValues } from '@codearena/validation';
import { useState } from 'react';
import { Controller, type Control, type FieldErrors } from 'react-hook-form';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../theme/tokens';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Icon, type IconName } from '../ui/Icons';
import { Input } from '../ui/Input';
import {
  AchievementsGridCard,
  ActivityHeatmapCard,
  AvatarRing,
  HandleClaimCard,
  LanguagePills,
  SubtleSignOutButton,
} from './ProfileVisuals';

type TeacherTab = 'overview' | 'edit' | 'security' | 'links';

const TABS: Array<{ key: TeacherTab; label: string; icon: IconName }> = [
  { key: 'overview', label: 'Overview', icon: 'dashboard' },
  { key: 'edit', label: 'Edit Profile', icon: 'user' },
  { key: 'security', label: 'Security', icon: 'shield' },
  { key: 'links', label: 'Links', icon: 'globe' },
];

interface TeacherProfileViewProps {
  user: UserProfile;
  portfolio?: PublicPortfolioData;
  streak?: StreakStatusData;
  classrooms: ClassroomSummary[];
  isDesktop: boolean;
  control: Control<UpdateProfileFormValues>;
  errors: FieldErrors<UpdateProfileFormValues>;
  isSubmitting: boolean;
  statusMsg: string | null;
  errorMsg: string | null;
  onSave: () => void;
  onHandleUpdated: (updated: UserProfile, msg: string) => void;
  onLogout: () => void;
  onLogoutAll: () => void;
  onOpenPortfolio: () => void;
  onCopyShareLink: () => void;
  onOpenTeacherStudio: () => void;
  onOpenClassroom: (classroomId: string) => void;
  onOpenExternalUrl: (url: string) => void;
  onCopyUrl: (url: string, label: string) => void;
  githubPreview: string;
  linkedinPreview: string;
}

function isHovered(state: unknown): boolean {
  return Boolean((state as { hovered?: boolean }).hovered);
}

export function TeacherProfileView({
  user,
  portfolio,
  streak,
  classrooms,
  isDesktop,
  control,
  errors,
  isSubmitting,
  statusMsg,
  errorMsg,
  onSave,
  onHandleUpdated,
  onLogout,
  onLogoutAll,
  onOpenPortfolio,
  onCopyShareLink,
  onOpenTeacherStudio,
  onOpenClassroom,
  onOpenExternalUrl,
  onCopyUrl,
  githubPreview,
  linkedinPreview,
}: TeacherProfileViewProps) {
  const [activeTab, setActiveTab] = useState<TeacherTab>('overview');

  const isAdmin =
    user.roles.includes(RoleName.PLATFORM_ADMIN) ||
    user.roles.includes(RoleName.INSTITUTION_ADMIN);
  const roleBadgeLabel = isAdmin ? 'Admin' : 'Teacher';
  const isVerified = user.emailVerified ?? Boolean(user.emailVerifiedAt);

  const ownedClassrooms = classrooms.filter(
    (c) => c.teacherId === user.id || c.myMembershipStatus === 'OWNER',
  );
  const activeList = ownedClassrooms.length > 0 ? ownedClassrooms : classrooms;
  const totalStudents = activeList.reduce((acc, c) => acc + c.studentCount, 0);
  const totalAssignments = activeList.reduce((acc, c) => acc + c.assignmentCount, 0);
  const totalPending = activeList.reduce((acc, c) => acc + (c.pendingCount ?? 0), 0);

  const portfolioSlug = user.handle || user.id;
  const portfolioUrl =
    Platform.OS === 'web' && typeof window !== 'undefined'
      ? `${window.location.origin}/u/${portfolioSlug}`
      : `/u/${portfolioSlug}`;

  return (
    <View style={styles.root}>
      {/* Top Horizontal Tab Bar */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabBar}
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={(state) => [
                styles.tabPill,
                active && styles.tabPillActive,
                !active && isHovered(state) && styles.tabPillHover,
              ]}
            >
              <Icon
                name={tab.icon}
                size={13}
                color={active ? colors.warning : colors.textSecondary}
              />
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Main 2-Column Split */}
      <View style={[styles.grid, isDesktop && styles.gridDesktop]}>
        {/* Left Identity Rail Card */}
        <View style={isDesktop ? styles.leftCol : styles.fullCol}>
          <Card style={styles.railCard}>
            <View style={styles.railHeader}>
              <AvatarRing name={user.name} avatarUrl={user.avatarUrl} size={68} accent="amber" />
              <Text style={styles.railName} numberOfLines={2}>
                {user.name}
              </Text>
              <Text style={styles.railEmail} numberOfLines={1}>
                {user.email}
              </Text>
              <Badge label={roleBadgeLabel} tone="warning" size="sm" />
            </View>

            <View style={styles.divider} />

            {/* Instructor KPI 2x2 Grid */}
            <View style={styles.kpiGrid}>
              <View style={styles.kpiCell}>
                <Text style={styles.kpiValue}>{activeList.length}</Text>
                <Text style={styles.kpiLabel}>Classrooms</Text>
              </View>
              <View style={styles.kpiCell}>
                <Text style={styles.kpiValue}>{totalStudents}</Text>
                <Text style={styles.kpiLabel}>Students</Text>
              </View>
              <View style={styles.kpiCell}>
                <Text style={styles.kpiValue}>{totalAssignments}</Text>
                <Text style={styles.kpiLabel}>Assignments</Text>
              </View>
              <View style={[styles.kpiCell, totalPending > 0 && styles.kpiCellAlert]}>
                <Text style={[styles.kpiValue, totalPending > 0 && styles.kpiValueAlert]}>
                  {totalPending}
                </Text>
                <Text style={styles.kpiLabel}>Pending</Text>
              </View>
            </View>

            {streak ? (
              <View style={styles.xpTrackCard}>
                <View style={styles.xpTrackHead}>
                  <Text style={styles.xpHeadLabel}>Activity XP</Text>
                  <Text style={styles.xpHeadValue}>{streak.xp} XP</Text>
                </View>
                <View style={styles.xpTrack}>
                  <View
                    style={[
                      styles.xpFill,
                      { width: `${Math.min(100, Math.max(8, (streak.xp % 500) / 5))}%` },
                    ]}
                  />
                </View>
              </View>
            ) : null}

            <View style={styles.railActions}>
              <Button
                label="Open Teacher Studio"
                size="sm"
                onPress={onOpenTeacherStudio}
              />
              <View style={styles.railBtnRow}>
                <View style={{ flex: 1 }}>
                  <Button
                    label="Portfolio"
                    variant="secondary"
                    size="sm"
                    onPress={onOpenPortfolio}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Button
                    label="Copy Link"
                    variant="secondary"
                    size="sm"
                    onPress={onCopyShareLink}
                  />
                </View>
              </View>
            </View>
          </Card>
        </View>

        {/* Right Workspace Card (Context-Aware by Active Tab) */}
        <View style={[isDesktop ? styles.rightCol : styles.fullCol, styles.rightStack]}>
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

          {activeTab === 'overview' ? (
            <View style={styles.tabStack}>
              {totalPending > 0 ? (
                <Card style={styles.pendingAlertCard}>
                  <View style={styles.pendingRow}>
                    <View style={styles.pendingCopy}>
                      <View style={styles.inlineTitle}>
                        <Icon name="bell" size={14} color={colors.warning} />
                        <Text style={styles.pendingTitle}>
                          {totalPending} Pending Join Request{totalPending === 1 ? '' : 's'}
                        </Text>
                      </View>
                      <Text style={styles.metaText}>
                        Review student requests inside your classrooms to approve access.
                      </Text>
                    </View>
                    <Button
                      label="Review"
                      variant="secondary"
                      size="sm"
                      onPress={onOpenTeacherStudio}
                    />
                  </View>
                </Card>
              ) : null}

              <Card>
                <View style={styles.sectionHeader}>
                  <View style={styles.inlineTitle}>
                    <Icon name="school" size={14} color={colors.textSecondary} />
                    <Text style={styles.sectionTitle}>Active Classrooms</Text>
                  </View>
                  <Badge label={`${activeList.length}`} tone="neutral" size="sm" />
                </View>

                {activeList.length === 0 ? (
                  <View style={styles.emptyBlock}>
                    <Text style={styles.metaText}>
                      No classrooms yet. Create your first classroom inside Teacher Studio.
                    </Text>
                    <Button
                      label="Go to Teacher Studio"
                      variant="secondary"
                      size="sm"
                      onPress={onOpenTeacherStudio}
                    />
                  </View>
                ) : (
                  <View style={styles.classList}>
                    {activeList.slice(0, 5).map((cls) => (
                      <Pressable
                        key={cls.id}
                        onPress={() => onOpenClassroom(cls.id)}
                        style={(state) => [
                          styles.classRow,
                          isHovered(state) && styles.classRowHover,
                        ]}
                      >
                        <View style={styles.classRowLeft}>
                          <Text style={styles.className} numberOfLines={1}>
                            {cls.name}
                          </Text>
                          <Text style={styles.classMeta}>
                            {cls.section ? `Section ${cls.section} · ` : ''}
                            {cls.studentCount} students · {cls.assignmentCount} assignments
                          </Text>
                        </View>
                        <View style={styles.classRowRight}>
                          {(cls.pendingCount ?? 0) > 0 ? (
                            <Badge label={`${cls.pendingCount} pending`} tone="warning" size="sm" />
                          ) : null}
                          <Icon name="chevronRight" size={14} color={colors.textMuted} />
                        </View>
                      </Pressable>
                    ))}
                  </View>
                )}
              </Card>

              <ActivityHeatmapCard activity={portfolio?.activity ?? []} compact />
              <AchievementsGridCard
                achievements={portfolio?.achievements ?? []}
                title="Personal Achievements"
              />
            </View>
          ) : null}

          {activeTab === 'edit' ? (
            <Card style={styles.formCard}>
              <View style={styles.inlineTitle}>
                <Icon name="user" size={14} color={colors.textSecondary} />
                <Text style={styles.sectionTitle}>Edit Profile</Text>
              </View>

              <View style={[styles.twoColFields, isDesktop && styles.twoColFieldsDesktop]}>
                <View style={styles.fieldFlex}>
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
                </View>
                <View style={styles.fieldFlex}>
                  <View style={styles.readOnlyWrap}>
                    <View style={styles.readOnlyLabelRow}>
                      <Text style={styles.fieldLabel}>Email</Text>
                      {isVerified ? <Badge label="Verified" tone="success" size="sm" /> : null}
                    </View>
                    <View style={styles.readOnlyBox}>
                      <Text style={styles.readOnlyText} numberOfLines={1}>
                        {user.email}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              <HandleClaimCard user={user} onHandleUpdated={onHandleUpdated} />

              <View style={[styles.twoColFields, isDesktop && styles.twoColFieldsDesktop]}>
                <View style={styles.fieldFlex}>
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
                </View>
                <View style={styles.fieldFlex}>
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
                </View>
              </View>

              <Controller
                control={control}
                name="bio"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label="Bio"
                    placeholder="Courses taught, research focus, or background"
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
                name="preferredLanguage"
                render={({ field: { onChange, value } }) => (
                  <LanguagePills value={value} onChange={onChange} />
                )}
              />

              <View style={styles.saveRow}>
                <Button label="Save Changes" onPress={onSave} loading={isSubmitting} />
              </View>
            </Card>
          ) : null}

          {activeTab === 'security' ? (
            <Card style={styles.formCard}>
              <View style={styles.inlineTitle}>
                <Icon name="shield" size={14} color={colors.textSecondary} />
                <Text style={styles.sectionTitle}>Security & Sessions</Text>
              </View>

              <View style={styles.infoRowCard}>
                <View style={styles.infoRowCopy}>
                  <Text style={styles.rowTitle}>Email Verification Status</Text>
                  <Text style={styles.metaText}>
                    {isVerified && user.emailVerifiedAt
                      ? `Verified on ${new Date(user.emailVerifiedAt).toLocaleDateString()}`
                      : isVerified
                        ? 'Your account email is verified.'
                        : 'Pending 6-digit Gmail OTP verification.'}
                  </Text>
                </View>
                <Badge
                  label={isVerified ? 'Verified' : 'Unverified'}
                  tone={isVerified ? 'success' : 'warning'}
                  size="sm"
                />
              </View>

              <View style={styles.infoRowCard}>
                <View style={styles.infoRowCopy}>
                  <Text style={styles.rowTitle}>Password Management</Text>
                  <Text style={styles.metaText}>
                    Email is locked to protect OTP verification. Password resets are handled via
                    one-time email reset links on the sign-in flow.
                  </Text>
                </View>
                <Icon name="lock" size={16} color={colors.textMuted} />
              </View>

              <View style={styles.divider} />

              <View style={styles.securityActions}>
                <SubtleSignOutButton label="Sign Out This Device" onPress={onLogout} />
                <SubtleSignOutButton label="Sign Out All Devices" onPress={onLogoutAll} />
              </View>
            </Card>
          ) : null}

          {activeTab === 'links' ? (
            <Card style={styles.formCard}>
              <View style={styles.inlineTitle}>
                <Icon name="globe" size={14} color={colors.textSecondary} />
                <Text style={styles.sectionTitle}>Public & Social Links</Text>
              </View>

              <View style={styles.linkCard}>
                <View style={styles.linkCopy}>
                  <Text style={styles.rowTitle}>Public Portfolio</Text>
                  <Text style={styles.metaText} numberOfLines={1}>
                    {portfolioUrl}
                  </Text>
                </View>
                <View style={styles.linkBtns}>
                  <Button label="Open" variant="secondary" size="sm" onPress={onOpenPortfolio} />
                  <Button label="Copy" variant="secondary" size="sm" onPress={onCopyShareLink} />
                </View>
              </View>

              <View style={styles.linkCard}>
                <View style={styles.linkCopy}>
                  <Text style={styles.rowTitle}>GitHub</Text>
                  <Text style={styles.metaText} numberOfLines={1}>
                    {githubPreview || 'Not set — add it inside Edit Profile'}
                  </Text>
                </View>
                {githubPreview ? (
                  <View style={styles.linkBtns}>
                    <Button
                      label="Open"
                      variant="secondary"
                      size="sm"
                      onPress={() => onOpenExternalUrl(githubPreview)}
                    />
                    <Button
                      label="Copy"
                      variant="secondary"
                      size="sm"
                      onPress={() => onCopyUrl(githubPreview, 'GitHub link')}
                    />
                  </View>
                ) : (
                  <Button
                    label="Add"
                    variant="secondary"
                    size="sm"
                    onPress={() => setActiveTab('edit')}
                  />
                )}
              </View>

              <View style={styles.linkCard}>
                <View style={styles.linkCopy}>
                  <Text style={styles.rowTitle}>LinkedIn</Text>
                  <Text style={styles.metaText} numberOfLines={1}>
                    {linkedinPreview || 'Not set — add it inside Edit Profile'}
                  </Text>
                </View>
                {linkedinPreview ? (
                  <View style={styles.linkBtns}>
                    <Button
                      label="Open"
                      variant="secondary"
                      size="sm"
                      onPress={() => onOpenExternalUrl(linkedinPreview)}
                    />
                    <Button
                      label="Copy"
                      variant="secondary"
                      size="sm"
                      onPress={() => onCopyUrl(linkedinPreview, 'LinkedIn link')}
                    />
                  </View>
                ) : (
                  <Button
                    label="Add"
                    variant="secondary"
                    size="sm"
                    onPress={() => setActiveTab('edit')}
                  />
                )}
              </View>
            </Card>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 12,
  },
  tabBar: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 2,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    height: 36,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  tabPillHover: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.borderBright,
  },
  tabPillActive: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderColor: 'rgba(245, 158, 11, 0.50)',
  },
  tabLabel: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: colors.text,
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
  rightStack: {
    gap: 12,
  },
  tabStack: {
    gap: 12,
  },
  railCard: {
    gap: 14,
    padding: 18,
  },
  railHeader: {
    alignItems: 'center',
    gap: 6,
  },
  railName: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
    textAlign: 'center',
    marginTop: 4,
  },
  railEmail: {
    color: colors.textSecondary,
    fontSize: 12.5,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  kpiCell: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: '#18181B',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 2,
  },
  kpiCellAlert: {
    borderColor: 'rgba(245, 158, 11, 0.35)',
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
  },
  kpiValue: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  kpiValueAlert: {
    color: '#FBBF24',
  },
  kpiLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  xpTrackCard: {
    gap: 6,
  },
  xpTrackHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  xpHeadLabel: {
    color: colors.textMuted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  xpHeadValue: {
    color: colors.success,
    fontSize: 11.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  xpTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: '#1E1E22',
    overflow: 'hidden',
  },
  xpFill: {
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.success,
  },
  railActions: {
    gap: 8,
  },
  railBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  formCard: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inlineTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  metaText: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  pendingAlertCard: {
    borderColor: 'rgba(245, 158, 11, 0.32)',
    backgroundColor: 'rgba(245, 158, 11, 0.06)',
  },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
  },
  pendingCopy: {
    flex: 1,
    minWidth: 180,
    gap: 3,
  },
  pendingTitle: {
    color: '#FBBF24',
    fontSize: 13.5,
    fontWeight: '600',
  },
  emptyBlock: {
    gap: 10,
    paddingVertical: 8,
    alignItems: 'flex-start',
  },
  classList: {
    gap: 6,
  },
  classRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: colors.border,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  classRowHover: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.borderBright,
  },
  classRowLeft: {
    flex: 1,
    gap: 2,
  },
  className: {
    color: colors.text,
    fontSize: 13.5,
    fontWeight: '600',
  },
  classMeta: {
    color: colors.textMuted,
    fontSize: 11.5,
  },
  classRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  twoColFields: {
    gap: 12,
  },
  twoColFieldsDesktop: {
    flexDirection: 'row',
  },
  fieldFlex: {
    flex: 1,
  },
  fieldLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  readOnlyWrap: {
    gap: spacing.xs,
  },
  readOnlyLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  readOnlyBox: {
    minHeight: 44,
    backgroundColor: '#131316',
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  readOnlyText: {
    color: colors.textMuted,
    fontSize: 14,
  },
  bioInput: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
  saveRow: {
    marginTop: 4,
  },
  infoRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: colors.border,
  },
  infoRowCopy: {
    flex: 1,
    gap: 3,
  },
  rowTitle: {
    color: colors.text,
    fontSize: 13.5,
    fontWeight: '600',
  },
  securityActions: {
    gap: 8,
  },
  linkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: colors.border,
  },
  linkCopy: {
    flex: 1,
    minWidth: 180,
    gap: 2,
  },
  linkBtns: {
    flexDirection: 'row',
    gap: 8,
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
