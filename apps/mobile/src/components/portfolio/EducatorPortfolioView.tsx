import {
  RoleName,
  type PublicEducatorSummary,
  type PublicPortfolioData,
} from '@codearena/shared-types';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../theme/tokens';
import { AvatarRing, EloSparkline } from '../profile/ProfileVisuals';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Icon, type IconName } from '../ui/Icons';
import {
  KpiProgressRing,
  MiniGlyph,
  PortfolioHeatmapCard,
  RankEmblem,
} from './PortfolioCharts';

interface EducatorPortfolioViewProps {
  portfolio: PublicPortfolioData;
  educator: PublicEducatorSummary;
  handle: string;
  memberSince: string;
  isDesktop: boolean;
  copied: boolean;
  onCopyShareLink: () => void;
  onExportPdf: () => void;
  onOpenUrl: (url?: string | null) => void;
  onOpenClassrooms: () => void;
  onOpenClassroom: (classroomId: string) => void;
}

function isHovered(state: unknown): boolean {
  return Boolean((state as { hovered?: boolean }).hovered);
}

function milestoneIcon(code: string): IconName {
  if (code.includes('classroom')) return 'school';
  if (code.includes('student')) return 'graduation';
  if (code.includes('assignment')) return 'clipboard';
  if (code.includes('reviewer')) return 'checkCircle';
  if (code.includes('interview')) return 'video';
  return 'award';
}

export function EducatorPortfolioView({
  portfolio,
  educator,
  handle,
  memberSince,
  isDesktop,
  copied,
  onCopyShareLink,
  onExportPdf,
  onOpenUrl,
  onOpenClassrooms,
  onOpenClassroom,
}: EducatorPortfolioViewProps) {
  const isAdmin =
    portfolio.roles.includes(RoleName.PLATFORM_ADMIN) ||
    portfolio.roles.includes(RoleName.INSTITUTION_ADMIN);
  const roleLabel = isAdmin ? 'Admin' : 'Educator';

  const diffDenom = Math.max(educator.assignedDifficulty.total, 1);
  const diffRows = [
    { label: 'Easy', count: educator.assignedDifficulty.easy, color: '#22C55E' },
    { label: 'Medium', count: educator.assignedDifficulty.medium, color: '#F59E0B' },
    { label: 'Hard', count: educator.assignedDifficulty.hard, color: '#EF4444' },
  ];

  // Build synthetic sparkline points from real teaching activity dates
  const activityCounts = educator.educatorActivity.map((d) => d.submissionsCount);
  const sparkHistory =
    activityCounts.length >= 2
      ? activityCounts.slice(-8).map((val, idx, arr) => ({
          contestId: String(idx),
          contestTitle: `W${idx + 1}`,
          ratingBefore: idx > 0 ? arr[idx - 1]! : val,
          ratingAfter: val,
          ratingDelta: idx > 0 ? val - arr[idx - 1]! : 0,
          endedAt: new Date().toISOString(),
        }))
      : [];

  function handleViewClassrooms() {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const el = document.getElementById('ca-educator-classrooms');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    onOpenClassrooms();
  }

  return (
    <View style={styles.content}>
      {/* Educator Hero Identity Banner */}
      <Card style={styles.heroCard}>
        <View style={[styles.heroInner, isDesktop && styles.heroInnerDesktop]}>
          {/* Left: Avatar + Identity + Actions */}
          <View style={styles.heroMain}>
            <View style={styles.avatarCol}>
              <AvatarRing
                name={portfolio.name}
                avatarUrl={portfolio.avatarUrl}
                size={82}
                accent="emerald"
              />
              <View style={styles.verifiedBadge}>
                <Icon name="checkCircle" size={11} color={colors.success} />
                <Text style={styles.verifiedBadgeText}>Verified {roleLabel}</Text>
              </View>
            </View>

            <View style={styles.identityCol}>
              <Text style={styles.heroName}>{portfolio.name}</Text>
              <Text style={styles.memberText}>
                Member since {memberSince} · @{handle}
              </Text>

              <View style={styles.pillsRow}>
                <Badge label={roleLabel} tone="warning" size="sm" />
                {portfolio.preferredLanguage ? (
                  <Badge
                    label={portfolio.preferredLanguage.toUpperCase()}
                    tone="neutral"
                    size="sm"
                  />
                ) : null}
                {portfolio.githubUrl ? (
                  <Pressable
                    onPress={() => onOpenUrl(portfolio.githubUrl)}
                    accessibilityRole="link"
                    accessibilityLabel="Open GitHub"
                    style={(state) => [styles.socialBtn, isHovered(state) && styles.btnHover]}
                  >
                    <MiniGlyph type="github" size={13} color={colors.textSecondary} />
                  </Pressable>
                ) : null}
                {portfolio.linkedinUrl ? (
                  <Pressable
                    onPress={() => onOpenUrl(portfolio.linkedinUrl)}
                    accessibilityRole="link"
                    accessibilityLabel="Open LinkedIn"
                    style={(state) => [styles.socialBtn, isHovered(state) && styles.btnHover]}
                  >
                    <MiniGlyph type="linkedin" size={13} color={colors.textSecondary} />
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={onCopyShareLink}
                  accessibilityRole="button"
                  accessibilityLabel="Copy portfolio URL"
                  style={(state) => [styles.socialBtn, isHovered(state) && styles.btnHover]}
                >
                  <MiniGlyph
                    type={copied ? 'check' : 'share'}
                    size={13}
                    color={copied ? colors.success : colors.textSecondary}
                  />
                </Pressable>
              </View>

              {portfolio.bio ? (
                <Text style={styles.bioText} numberOfLines={2}>
                  {portfolio.bio}
                </Text>
              ) : null}

              <View style={styles.actionRow}>
                <Pressable
                  onPress={handleViewClassrooms}
                  accessibilityRole="button"
                  style={(state) => [styles.actionPill, isHovered(state) && styles.btnHover]}
                >
                  <Icon name="school" size={13} color={colors.textSecondary} />
                  <Text style={styles.actionPillText}>View Classrooms</Text>
                </Pressable>

                {Platform.OS === 'web' ? (
                  <Pressable
                    onPress={onExportPdf}
                    accessibilityRole="button"
                    style={(state) => [styles.actionPill, isHovered(state) && styles.btnHover]}
                  >
                    <MiniGlyph type="pdf" size={13} color={colors.textSecondary} />
                    <Text style={styles.actionPillText}>Export Educator CV</Text>
                  </Pressable>
                ) : null}

                <Pressable
                  onPress={onOpenClassrooms}
                  accessibilityRole="button"
                  style={(state) => [styles.actionPill, isHovered(state) && styles.btnHover]}
                >
                  <Icon name="arrowRight" size={13} color={colors.textSecondary} />
                  <Text style={styles.actionPillText}>Join a Class</Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* Right Summary Card */}
          <View style={styles.summaryBox}>
            <View style={styles.summaryTop}>
              <RankEmblem rankTitle={roleLabel === 'Admin' ? 'Grandmaster' : 'Pupil'} size={44} />
              <View style={styles.summaryTitleCol}>
                <Text style={styles.summaryHeading}>{roleLabel}</Text>
                <Text style={styles.summarySub}>
                  {educator.reviewsCompleted} reviews · {educator.interviewsHosted} interviews
                </Text>
              </View>
            </View>

            <View style={styles.summaryStatsRow}>
              <View style={styles.summaryStat}>
                <Text style={styles.summaryVal}>{educator.studentsTaught}</Text>
                <Text style={styles.summaryLbl}>Students</Text>
              </View>
              <View style={styles.summaryStat}>
                <Text style={styles.summaryVal}>{educator.activeClassroomsCount}</Text>
                <Text style={styles.summaryLbl}>Classrooms</Text>
              </View>
            </View>

            <View style={styles.summaryFoot}>
              <Text style={styles.summarySub}>Teaching Activity</Text>
              <EloSparkline
                rating={Math.max(educator.assignmentsCount + educator.notesCount, 1)}
                ratingHistory={sparkHistory}
                width={90}
                height={24}
              />
            </View>
          </View>
        </View>
      </Card>

      {/* 3-Card KPI Stat Row */}
      <View style={[styles.kpiRow, isDesktop && styles.kpiRowDesktop]}>
        <Card style={styles.kpiCard}>
          <View style={styles.kpiLeft}>
            <View style={styles.kpiIconBox}>
              <Icon name="graduation" size={17} color={colors.success} />
            </View>
            <View>
              <Text style={styles.kpiValue}>{educator.studentsTaught}</Text>
              <Text style={styles.kpiLabel}>Approved students</Text>
            </View>
          </View>
          <KpiProgressRing value={educator.studentsTaught} max={50} color={colors.success} />
        </Card>

        <Card style={styles.kpiCard}>
          <View style={styles.kpiLeft}>
            <View style={styles.kpiIconBox}>
              <Icon name="school" size={17} color={colors.warning} />
            </View>
            <View>
              <Text style={styles.kpiValue}>{educator.activeClassroomsCount}</Text>
              <Text style={styles.kpiLabel}>Active classrooms</Text>
            </View>
          </View>
          <KpiProgressRing value={educator.activeClassroomsCount} max={10} color={colors.warning} />
        </Card>

        <Card style={styles.kpiCard}>
          <View style={styles.kpiLeft}>
            <View style={styles.kpiIconBox}>
              <Icon name="code" size={17} color={colors.success} />
            </View>
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.kpiOutputVal}>
                {educator.assignmentsCount} Assignments · {educator.notesCount} Notes
              </Text>
              <Text style={styles.kpiLabel}>
                {educator.reviewsCompleted} reviews completed
              </Text>
            </View>
          </View>
          <KpiProgressRing
            value={educator.assignmentsCount + educator.notesCount}
            max={25}
            color={colors.success}
          />
        </Card>
      </View>

      {/* Main Asymmetric Bento (~35% Left / ~65% Right) */}
      <View style={[styles.bentoGrid, isDesktop && styles.bentoGridDesktop]}>
        {/* Left Column */}
        <View style={[isDesktop ? styles.bentoLeft : styles.fullCol, styles.stackCol]}>
          {/* Teaching Domains & Core Expertise */}
          <Card style={styles.sectionCard}>
            <View style={styles.sectionHead}>
              <View style={styles.titleRow}>
                <Icon name="compass" size={14} color={colors.success} />
                <Text style={styles.cardTitle}>Teaching Domains & Expertise</Text>
              </View>
            </View>

            {educator.teachingDomains.length === 0 ? (
              <Text style={styles.metaText}>
                Assign problems inside classrooms to showcase topic domains automatically.
              </Text>
            ) : (
              <View style={styles.domainList}>
                {educator.teachingDomains.map((dom) => (
                  <View key={dom.slug} style={styles.domainItem}>
                    <View style={styles.domainTop}>
                      <Text style={styles.domainName} numberOfLines={1}>
                        {dom.name}
                      </Text>
                      <Text style={styles.domainPct}>
                        {dom.percent}% · {dom.count}
                      </Text>
                    </View>
                    <View style={styles.domainTrack}>
                      <View
                        style={[
                          styles.domainFill,
                          { width: `${Math.max(dom.percent, 8)}%` },
                        ]}
                      />
                    </View>
                  </View>
                ))}
              </View>
            )}
          </Card>

          {/* Educator Milestones */}
          <Card style={styles.sectionCard}>
            <View style={styles.sectionHead}>
              <View style={styles.titleRow}>
                <Icon name="award" size={14} color={colors.warning} />
                <Text style={styles.cardTitle}>Educator Milestones</Text>
              </View>
              <Badge
                label={`${educator.educatorMilestones.filter((m) => m.unlocked).length}/${educator.educatorMilestones.length}`}
                tone="warning"
                size="sm"
              />
            </View>

            <View style={styles.milestoneGrid}>
              {educator.educatorMilestones.map((m) => (
                <View
                  key={m.code}
                  style={[styles.milestoneTile, m.unlocked && styles.milestoneUnlocked]}
                >
                  <View style={styles.milestoneIconWrap}>
                    <Icon
                      name={milestoneIcon(m.code)}
                      size={16}
                      color={m.unlocked ? colors.warning : colors.textMuted}
                    />
                  </View>
                  <Text
                    style={[styles.milestoneTitle, !m.unlocked && styles.milestoneMuted]}
                    numberOfLines={2}
                  >
                    {m.title}
                  </Text>
                </View>
              ))}
            </View>
          </Card>

          {/* Credentials & Profile Summary */}
          <Card style={styles.sectionCard}>
            <View style={styles.titleRow}>
              <Icon name="user" size={14} color={colors.textSecondary} />
              <Text style={styles.cardTitle}>Credentials & Profile Summary</Text>
            </View>
            <Text style={styles.metaText}>
              {portfolio.bio || 'No bio added yet. Update it inside Edit Profile.'}
            </Text>
            {portfolio.preferredLanguage ? (
              <View style={styles.credPillRow}>
                <Text style={styles.credLabel}>Primary Language:</Text>
                <Badge label={portfolio.preferredLanguage.toUpperCase()} tone="neutral" size="sm" />
              </View>
            ) : null}
          </Card>
        </View>

        {/* Right Column */}
        <View style={[isDesktop ? styles.bentoRight : styles.fullCol, styles.stackCol]}>
          {/* Active Classrooms */}
          <View
            nativeID="ca-educator-classrooms"
            {...(Platform.OS === 'web' ? ({ id: 'ca-educator-classrooms' } as object) : {})}
          >
            <Card style={styles.sectionCard}>
              <View style={styles.sectionHead}>
                <View style={styles.titleRow}>
                  <Icon name="school" size={14} color={colors.textSecondary} />
                  <Text style={styles.cardTitle}>Active Classrooms</Text>
                </View>
                <Badge label={`${educator.classrooms.length}`} tone="neutral" size="sm" />
              </View>

              {educator.classrooms.length === 0 ? (
                <Text style={styles.metaText}>No active classrooms published yet.</Text>
              ) : (
                <View style={styles.classList}>
                  {educator.classrooms.map((cls) => (
                    <View key={cls.id} style={styles.classRow}>
                      <View style={styles.classIconBox}>
                        <Icon name="school" size={16} color={colors.success} />
                      </View>
                      <View style={styles.classInfo}>
                        <Text style={styles.className} numberOfLines={1}>
                          {cls.name}
                          {cls.section ? ` · Sec ${cls.section}` : ''}
                        </Text>
                        <Text style={styles.classMeta} numberOfLines={1}>
                          {cls.studentCount} Students · {cls.assignmentCount} Assignments
                          {cls.description ? ` · ${cls.description}` : ''}
                        </Text>
                      </View>
                      <View style={styles.classActions}>
                        <Badge
                          label={cls.requiresApproval ? 'Approval Required' : 'Open'}
                          tone={cls.requiresApproval ? 'success' : 'neutral'}
                          size="sm"
                        />
                        <Button
                          label="Open Class"
                          variant="secondary"
                          size="sm"
                          onPress={() => onOpenClassroom(cls.id)}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </Card>
          </View>

          {/* Bottom Split Row: Assigned Difficulty + Educator Activity Heatmap */}
          <View style={[styles.bottomSplit, isDesktop && styles.bottomSplitDesktop]}>
            <View style={isDesktop ? styles.splitHalf : styles.fullCol}>
              <Card style={styles.sectionCard}>
                <View style={styles.sectionHead}>
                  <View style={styles.titleRow}>
                    <Icon name="target" size={14} color={colors.textSecondary} />
                    <Text style={styles.cardTitle}>Assigned Problems & Impact</Text>
                  </View>
                </View>

                <Text style={styles.assignedCountBig}>
                  {educator.assignedDifficulty.total}{' '}
                  <Text style={styles.assignedSub}>Assigned Problems</Text>
                </Text>

                <View style={styles.diffList}>
                  {diffRows.map((row) => {
                    const pct =
                      educator.assignedDifficulty.total > 0
                        ? Math.round((row.count / diffDenom) * 100)
                        : 0;
                    return (
                      <View key={row.label} style={styles.diffItem}>
                        <View style={styles.diffHead}>
                          <Text style={[styles.diffNum, { color: row.color }]}>{row.count}</Text>
                          <Text style={styles.diffLbl}>{row.label}</Text>
                        </View>
                        <View style={styles.diffTrack}>
                          <View
                            style={[
                              styles.diffFill,
                              {
                                backgroundColor: row.color,
                                width: `${educator.assignedDifficulty.total > 0 ? Math.max(pct, row.count > 0 ? 10 : 0) : 0}%`,
                              },
                            ]}
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>

                <View style={styles.acceptRow}>
                  <Text style={styles.metaText}>Student Acceptance Rate</Text>
                  <Text style={styles.acceptVal}>{educator.studentAcceptanceRate}%</Text>
                </View>

                {educator.teachingDomains.length > 0 ? (
                  <View style={styles.tagRow}>
                    {educator.teachingDomains.slice(0, 5).map((tag) => (
                      <View key={tag.slug} style={styles.tagChip}>
                        <Text style={styles.tagChipText}>{tag.name}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </Card>
            </View>

            <View style={isDesktop ? styles.splitHalf : styles.fullCol}>
              <PortfolioHeatmapCard activity={educator.educatorActivity} />
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 12,
  },
  heroCard: {
    padding: 20,
    ...(Platform.OS === 'web'
      ? ({
          backgroundImage:
            'radial-gradient(460px 180px at 8% 100%, rgba(16,185,129,0.10), transparent 70%), radial-gradient(460px 200px at 94% 100%, rgba(245,158,11,0.11), transparent 70%)',
        } as object)
      : {}),
  },
  heroInner: {
    gap: 18,
  },
  heroInnerDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
    flexWrap: 'wrap',
  },
  avatarCol: {
    alignItems: 'center',
    gap: 6,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.full,
    backgroundColor: 'rgba(34, 197, 94, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.35)',
  },
  verifiedBadgeText: {
    color: '#34D399',
    fontSize: 10.5,
    fontWeight: '700',
  },
  identityCol: {
    flex: 1,
    minWidth: 220,
    gap: 5,
  },
  heroName: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  memberText: {
    color: colors.textMuted,
    fontSize: 12.5,
  },
  pillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  socialBtn: {
    width: 26,
    height: 26,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  bioText: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  actionPill: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderBright,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  actionPillText: {
    color: colors.text,
    fontSize: 12.5,
    fontWeight: '600',
  },
  btnHover: {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.borderBright,
  },
  summaryBox: {
    minWidth: 228,
    backgroundColor: 'rgba(20, 20, 24, 0.90)',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.30)',
    padding: 14,
    gap: 10,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  summaryTitleCol: {
    gap: 2,
  },
  summaryHeading: {
    color: '#FBBF24',
    fontSize: 15,
    fontWeight: '700',
  },
  summarySub: {
    color: colors.textMuted,
    fontSize: 11,
  },
  summaryStatsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  summaryStat: {
    flex: 1,
    backgroundColor: '#18181B',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  summaryVal: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  summaryLbl: {
    color: colors.textMuted,
    fontSize: 10.5,
    fontWeight: '600',
  },
  summaryFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  kpiRow: {
    gap: 12,
  },
  kpiRowDesktop: {
    flexDirection: 'row',
  },
  kpiCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  kpiLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexShrink: 1,
  },
  kpiIconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  kpiValue: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  kpiOutputVal: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  kpiLabel: {
    color: colors.textMuted,
    fontSize: 11.5,
    fontWeight: '500',
  },
  bentoGrid: {
    gap: 12,
  },
  bentoGridDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  bentoLeft: {
    flex: 35,
  },
  bentoRight: {
    flex: 65,
  },
  fullCol: {
    width: '100%',
  },
  stackCol: {
    gap: 12,
  },
  sectionCard: {
    padding: 16,
    gap: 12,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 14.5,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  metaText: {
    color: colors.textMuted,
    fontSize: 12.5,
    lineHeight: 18,
  },
  domainList: {
    gap: 10,
  },
  domainItem: {
    gap: 5,
  },
  domainTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  domainName: {
    color: colors.textSecondary,
    fontSize: 12.5,
    fontWeight: '500',
    flex: 1,
  },
  domainPct: {
    color: colors.textMuted,
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  domainTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: '#1E1E22',
    overflow: 'hidden',
  },
  domainFill: {
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.success,
  },
  milestoneGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  milestoneTile: {
    flexBasis: '47%',
    flexGrow: 1,
    minWidth: 112,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: colors.border,
    opacity: 0.62,
  },
  milestoneUnlocked: {
    opacity: 1,
    borderColor: 'rgba(245, 158, 11, 0.36)',
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
  },
  milestoneIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#111114',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  milestoneTitle: {
    color: colors.text,
    fontSize: 11.5,
    fontWeight: '600',
    flex: 1,
    lineHeight: 15,
  },
  milestoneMuted: {
    color: colors.textMuted,
  },
  credPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  credLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  classList: {
    gap: 8,
  },
  classRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: '#18181B',
    borderWidth: 1,
    borderColor: colors.border,
  },
  classIconBox: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    backgroundColor: 'rgba(34, 197, 94, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  classInfo: {
    flex: 1,
    minWidth: 170,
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
  classActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bottomSplit: {
    gap: 12,
  },
  bottomSplitDesktop: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  splitHalf: {
    flex: 1,
  },
  assignedCountBig: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  assignedSub: {
    color: colors.textMuted,
    fontSize: 12.5,
    fontWeight: '500',
  },
  diffList: {
    gap: 8,
  },
  diffItem: {
    gap: 4,
  },
  diffHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  diffNum: {
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  diffLbl: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  diffTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: '#1E1E22',
    overflow: 'hidden',
  },
  diffFill: {
    height: 5,
    borderRadius: 3,
  },
  acceptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  acceptVal: {
    color: colors.success,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tagChipText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
});
