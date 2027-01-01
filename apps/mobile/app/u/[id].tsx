import { RoleName } from '@codearena/shared-types';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { EducatorPortfolioView } from '../../src/components/portfolio/EducatorPortfolioView';
import {
  DifficultyDonutCard,
  EloRatingChartCard,
  KpiFlameGauge,
  KpiProgressRing,
  KpiRadialTicks,
  MetallicAchievementsCard,
  MiniGlyph,
  PortfolioHeatmapCard,
  RankEmblem,
} from '../../src/components/portfolio/PortfolioCharts';
import { AvatarRing, EloSparkline } from '../../src/components/profile/ProfileVisuals';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { Icon } from '../../src/components/ui/Icons';
import { Screen } from '../../src/components/ui/Screen';
import { apiClient } from '../../src/lib/api';
import { useAuthStore } from '../../src/stores/auth.store';
import { colors, radius, spacing } from '../../src/theme/tokens';

function isHovered(state: unknown): boolean {
  return Boolean((state as { hovered?: boolean }).hovered);
}

function deriveHandle(name: string, id: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 20);
  return slug || id.slice(0, 8);
}

export default function PublicPortfolioScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const authUser = useAuthStore((s) => s.user);
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;
  const [copied, setCopied] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ['public-portfolio', id],
    queryFn: () => apiClient.users.getPortfolio(id),
    enabled: Boolean(id),
  });

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const styleId = 'ca-portfolio-print-css';
    if (document.getElementById(styleId)) return;
    const styleEl = document.createElement('style');
    styleEl.id = styleId;
    styleEl.textContent = `
      @media print {
        body { background: #09090B !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        [data-print-hide="true"] { display: none !important; }
      }
    `;
    document.head.appendChild(styleEl);
  }, []);

  const portfolio = data?.data;
  const isOwner = Boolean(authUser?.id && portfolio?.id && authUser.id === portfolio.id);
  const isEducator = Boolean(
    portfolio?.educator &&
      portfolio.roles.some(
        (r) =>
          r === RoleName.TEACHER ||
          r === RoleName.INSTITUTION_ADMIN ||
          r === RoleName.PLATFORM_ADMIN,
      ),
  );
  const handle = portfolio
    ? portfolio.handle || deriveHandle(portfolio.name, portfolio.id)
    : '';
  const memberSince = portfolio
    ? new Date(portfolio.createdAt).toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric',
      })
    : '';

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace((authUser ? '/(tabs)' : '/') as never);
  }

  function handleCopyShareLink() {
    if (!portfolio?.id) return;
    const slug = portfolio.handle || portfolio.id;
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.navigator?.clipboard) {
      const shareUrl = `${window.location.origin}/u/${slug}`;
      void window.navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  function handleExportPdf() {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.print();
    } else {
      handleCopyShareLink();
    }
  }

  function handleOpenUrl(url?: string | null) {
    if (!url || !/^https?:\/\//i.test(url)) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      void Linking.openURL(url);
    }
  }

  return (
    <Screen scroll maxWidth={1120}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Top Breadcrumb & Owner Action Bar */}
      <View style={styles.topBar} {...(Platform.OS === 'web' ? ({ dataSet: { printHide: 'true' } } as object) : {})}>
        <View style={styles.breadcrumbRow}>
          <Pressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={(state) => [styles.backBtn, isHovered(state) && styles.iconBtnHover]}
          >
            <Icon name="chevronLeft" size={16} color={colors.textSecondary} />
          </Pressable>
          <Text style={styles.brandText}>CodeArena</Text>
          <Text style={styles.slash}>/</Text>
          <Text style={styles.crumbMuted}>
            {isEducator ? 'Public Educator Portfolio' : 'Public Portfolio'}
          </Text>
          {handle ? (
            <>
              <Text style={styles.slash}>/</Text>
              <Text style={styles.crumbActive}>@{handle}</Text>
            </>
          ) : null}
        </View>

        {isOwner ? (
          <View style={styles.topRightActions}>
            <Pressable
              onPress={() => router.push('/(tabs)/profile' as never)}
              accessibilityRole="button"
              accessibilityLabel="Edit Portfolio"
              style={(state) => [styles.editPill, isHovered(state) && styles.iconBtnHover]}
            >
              <MiniGlyph type="edit" size={13} color={colors.text} />
              <Text style={styles.editPillText}>Edit Portfolio</Text>
            </Pressable>
            <Pressable
              onPress={handleCopyShareLink}
              accessibilityRole="button"
              accessibilityLabel="Copy portfolio URL"
              style={(state) => [styles.iconSquareBtn, isHovered(state) && styles.iconBtnHover]}
            >
              <MiniGlyph
                type={copied ? 'check' : 'copy'}
                size={14}
                color={copied ? colors.success : colors.textSecondary}
              />
            </Pressable>
          </View>
        ) : null}
      </View>

      {isLoading ? (
        <View style={styles.centerState}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.metaText}>Loading developer portfolio...</Text>
        </View>
      ) : null}

      {error || (!isLoading && !portfolio) ? (
        <Card style={styles.errorCard}>
          <Text style={styles.errorTitle}>Portfolio not found</Text>
          <Text style={styles.metaText}>This portfolio link may be invalid or no longer public.</Text>
          <Button label="Back to CodeArena" variant="secondary" size="sm" onPress={handleBack} />
        </Card>
      ) : null}

      {portfolio && isEducator && portfolio.educator ? (
        <EducatorPortfolioView
          portfolio={portfolio}
          educator={portfolio.educator}
          handle={handle}
          memberSince={memberSince}
          isDesktop={isDesktop}
          copied={copied}
          onCopyShareLink={handleCopyShareLink}
          onExportPdf={handleExportPdf}
          onOpenUrl={handleOpenUrl}
          onOpenClassrooms={() => router.push('/classrooms' as never)}
          onOpenClassroom={(classroomId) => router.push(`/classrooms/${classroomId}` as never)}
        />
      ) : null}

      {portfolio && !isEducator ? (
        <View style={styles.content}>
          {/* Hero Identity Banner */}
          <Card style={styles.heroCard}>
            <View style={[styles.heroInner, isDesktop && styles.heroInnerDesktop]}>
              {/* Left: Avatar + Name + Handle + Social Links */}
              <View style={styles.heroLeft}>
                <View style={styles.avatarWrap}>
                  <AvatarRing
                    name={portfolio.name}
                    avatarUrl={portfolio.avatarUrl}
                    size={76}
                    accent="emerald"
                  />
                  <View style={styles.onlineDot} />
                </View>

                <View style={styles.identityCol}>
                  <Text style={styles.heroName} numberOfLines={1}>
                    {portfolio.name}
                  </Text>
                  <Text style={styles.memberText}>Member since {memberSince}</Text>
                  <View style={styles.badgesRow}>
                    <View style={styles.handlePill}>
                      <Text style={styles.handleText}>@{handle}</Text>
                    </View>
                    {portfolio.preferredLanguage ? (
                      <Badge
                        label={portfolio.preferredLanguage.toUpperCase()}
                        tone="neutral"
                        size="sm"
                      />
                    ) : null}
                  </View>
                  {portfolio.bio ? (
                    <Text style={styles.bioText} numberOfLines={2}>
                      {portfolio.bio}
                    </Text>
                  ) : null}

                  <View style={styles.socialRow}>
                    {portfolio.githubUrl ? (
                      <Pressable
                        onPress={() => handleOpenUrl(portfolio.githubUrl)}
                        accessibilityRole="link"
                        accessibilityLabel="Open GitHub profile"
                        style={(state) => [styles.socialBtn, isHovered(state) && styles.iconBtnHover]}
                      >
                        <MiniGlyph type="github" size={14} color={colors.textSecondary} />
                      </Pressable>
                    ) : null}
                    {portfolio.linkedinUrl ? (
                      <Pressable
                        onPress={() => handleOpenUrl(portfolio.linkedinUrl)}
                        accessibilityRole="link"
                        accessibilityLabel="Open LinkedIn profile"
                        style={(state) => [styles.socialBtn, isHovered(state) && styles.iconBtnHover]}
                      >
                        <MiniGlyph type="linkedin" size={14} color={colors.textSecondary} />
                      </Pressable>
                    ) : null}
                    <Pressable
                      onPress={handleCopyShareLink}
                      accessibilityRole="button"
                      accessibilityLabel="Share portfolio link"
                      style={(state) => [styles.socialBtn, isHovered(state) && styles.iconBtnHover]}
                    >
                      <MiniGlyph
                        type={copied ? 'check' : 'share'}
                        size={14}
                        color={copied ? colors.success : colors.textSecondary}
                      />
                    </Pressable>
                  </View>
                </View>
              </View>

              {/* Center: Copy & Export Actions */}
              <View style={styles.heroCenterActions}>
                <Pressable
                  onPress={handleCopyShareLink}
                  accessibilityRole="button"
                  style={(state) => [styles.actionPill, isHovered(state) && styles.iconBtnHover]}
                >
                  <MiniGlyph
                    type={copied ? 'check' : 'copy'}
                    size={13}
                    color={copied ? colors.success : colors.textSecondary}
                  />
                  <Text style={styles.actionPillText}>
                    {copied ? 'Link Copied' : 'Copy Share Link'}
                  </Text>
                </Pressable>

                {Platform.OS === 'web' ? (
                  <Pressable
                    onPress={handleExportPdf}
                    accessibilityRole="button"
                    style={(state) => [styles.actionPill, isHovered(state) && styles.iconBtnHover]}
                  >
                    <MiniGlyph type="pdf" size={13} color={colors.textSecondary} />
                    <Text style={styles.actionPillText}>Export Resume PDF</Text>
                  </Pressable>
                ) : null}
              </View>

              {/* Right: Rank Emblem + ELO + Sparkline */}
              <View style={styles.heroRight}>
                <View style={styles.rankCol}>
                  <RankEmblem rankTitle={portfolio.rankTitle} size={52} />
                  <Badge label={portfolio.rankTitle} tone="warning" size="sm" />
                </View>
                <View style={styles.eloCol}>
                  <Text style={styles.eloBig}>{portfolio.rating}</Text>
                  <Text style={styles.peakText}>Peak: {portfolio.maxRating}</Text>
                  <EloSparkline
                    rating={portfolio.rating}
                    ratingHistory={portfolio.ratingHistory}
                    width={96}
                    height={26}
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
                  <Icon name="code" size={16} color={colors.textSecondary} />
                </View>
                <View>
                  <Text style={styles.kpiValue}>{portfolio.stats.totalSolved}</Text>
                  <Text style={styles.kpiLabel}>Total Solved</Text>
                </View>
              </View>
              <KpiProgressRing value={portfolio.stats.totalSolved} max={100} />
            </Card>

            <Card style={styles.kpiCard}>
              <View style={styles.kpiLeft}>
                <View style={styles.kpiIconBox}>
                  <Icon name="target" size={16} color={colors.textSecondary} />
                </View>
                <View>
                  <Text style={styles.kpiValue}>{portfolio.stats.acceptanceRate}%</Text>
                  <Text style={styles.kpiLabel}>Acceptance</Text>
                </View>
              </View>
              <KpiRadialTicks percent={portfolio.stats.acceptanceRate} />
            </Card>

            <Card style={styles.kpiCard}>
              <View style={styles.kpiLeft}>
                <View style={styles.kpiIconBox}>
                  <Icon name="flame" size={16} color={colors.textSecondary} />
                </View>
                <View>
                  <Text style={styles.kpiValue}>{portfolio.stats.currentStreak}d</Text>
                  <Text style={styles.kpiLabel}>Current Streak</Text>
                </View>
              </View>
              <KpiFlameGauge streak={portfolio.stats.currentStreak} />
            </Card>
          </View>

          {/* Asymmetric 2-Column Bento (~38% Left / ~62% Right) */}
          <View style={[styles.bentoGrid, isDesktop && styles.bentoGridDesktop]}>
            <View style={[isDesktop ? styles.bentoLeft : styles.fullCol, styles.stackCol]}>
              <DifficultyDonutCard
                easy={portfolio.stats.easySolved}
                medium={portfolio.stats.mediumSolved}
                hard={portfolio.stats.hardSolved}
                totalSolved={portfolio.stats.totalSolved}
              />
              <MetallicAchievementsCard achievements={portfolio.achievements} />
            </View>

            <View style={[isDesktop ? styles.bentoRight : styles.fullCol, styles.stackCol]}>
              <EloRatingChartCard
                rating={portfolio.rating}
                ratingHistory={portfolio.ratingHistory}
              />
              <PortfolioHeatmapCard activity={portfolio.activity} />
            </View>
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
    marginBottom: 2,
  },
  breadcrumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  backBtn: {
    width: 30,
    height: 30,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  brandText: {
    color: colors.text,
    fontSize: 13.5,
    fontWeight: '700',
  },
  slash: {
    color: colors.textMuted,
    fontSize: 13,
  },
  crumbMuted: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  crumbActive: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editPill: {
    height: 32,
    borderRadius: radius.full,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderBright,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  editPillText: {
    color: colors.text,
    fontSize: 12.5,
    fontWeight: '600',
  },
  iconSquareBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  iconBtnHover: {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.borderBright,
  },
  centerState: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 10,
  },
  errorCard: {
    alignItems: 'flex-start',
    gap: 10,
    padding: 20,
  },
  errorTitle: {
    color: colors.danger,
    fontSize: 16,
    fontWeight: '700',
  },
  metaText: {
    color: colors.textMuted,
    fontSize: 13,
  },
  content: {
    gap: 12,
  },
  heroCard: {
    padding: 20,
    ...(Platform.OS === 'web'
      ? ({
          backgroundImage:
            'radial-gradient(480px 180px at 8% 100%, rgba(245,158,11,0.09), transparent 70%), radial-gradient(520px 200px at 94% 100%, rgba(16,185,129,0.11), transparent 70%)',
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
  heroLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    flexShrink: 1,
    minWidth: 230,
  },
  avatarWrap: {
    position: 'relative',
  },
  onlineDot: {
    position: 'absolute',
    right: 3,
    bottom: 3,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.success,
    borderWidth: 2.5,
    borderColor: colors.surface,
  },
  identityCol: {
    gap: 4,
    flexShrink: 1,
  },
  heroName: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  memberText: {
    color: colors.textMuted,
    fontSize: 12,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  handlePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  handleText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  bioText: {
    color: colors.textSecondary,
    fontSize: 12.5,
    lineHeight: 17,
    marginTop: 2,
  },
  socialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  socialBtn: {
    width: 28,
    height: 28,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  heroCenterActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    flexShrink: 0,
  },
  actionPill: {
    height: 36,
    paddingHorizontal: 13,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderBright,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  actionPillText: {
    color: colors.text,
    fontSize: 12.5,
    fontWeight: '600',
  },
  heroRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    flexShrink: 0,
  },
  rankCol: {
    alignItems: 'center',
    gap: 4,
  },
  eloCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  eloBig: {
    color: colors.warning,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
    lineHeight: 30,
  },
  peakText: {
    color: colors.textMuted,
    fontSize: 11.5,
    marginBottom: 4,
    fontVariant: ['tabular-nums'],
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
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  kpiLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  kpiIconBox: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
    fontVariant: ['tabular-nums'],
  },
  kpiLabel: {
    color: colors.textMuted,
    fontSize: 12,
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
    flex: 38,
  },
  bentoRight: {
    flex: 62,
  },
  fullCol: {
    width: '100%',
  },
  stackCol: {
    gap: 12,
  },
});
