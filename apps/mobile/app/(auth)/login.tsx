import { ApiClientError } from '@codearena/api-client';
import { loginSchema, type LoginInput } from '@codearena/validation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ChromeScene } from '../../src/components/landing/ChromeScene';
import {
  createLandingMotionState,
  type LandingMotionState,
} from '../../src/components/landing/stageStore';
import { Icon } from '../../src/components/ui/Icons';
import { SectorNodeMark } from '../../src/components/ui/SectorNodeMark';
import { apiClient } from '../../src/lib/api';
import { useAuthStore } from '../../src/stores/auth.store';
import { colors, radius, spacing } from '../../src/theme/tokens';

export default function LoginScreen() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const reducedMotion =
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  const backdropFade = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const cardSlide = useRef(new Animated.Value(reducedMotion ? 0 : 18)).current;
  const cardScale = useRef(new Animated.Value(reducedMotion ? 1 : 0.965)).current;
  const motionRef = useRef<LandingMotionState>(createLandingMotionState(0.72));

  useEffect(() => {
    if (reducedMotion) return;
    const useNative = Platform.OS !== 'web';
    Animated.parallel([
      Animated.timing(backdropFade, {
        toValue: 1,
        duration: 300,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(cardSlide, {
        toValue: 0,
        duration: 340,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(cardScale, {
        toValue: 1,
        duration: 340,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
    ]).start();
  }, [backdropFade, cardScale, cardSlide, reducedMotion]);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values: LoginInput) {
    setServerError(null);
    try {
      const response = await apiClient.auth.login(values);
      await setSession(response.data);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to reach server. Please try again.');
      }
    }
  }

  return (
    <View style={styles.stageRoot}>
      <ChromeScene variant="login" motionRef={motionRef} />
      <Animated.View
        pointerEvents="none"
        style={[styles.backdropScrim, { opacity: backdropFade }]}
      />

      <View style={styles.topNav}>
        <Pressable onPress={() => router.navigate('/' as never)} style={styles.backBtn}>
          <Icon name="chevronLeft" size={15} color={colors.textSecondary} />
          <Text style={styles.backText}>CodeArena Overview</Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollCenter}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View
          style={[
            styles.glassCard,
            {
              opacity: backdropFade,
              transform: [
                ...(Platform.OS === 'web' ? ([{ perspective: 1100 }] as never[]) : []),
                { translateY: cardSlide },
                { scale: cardScale },
              ],
            },
          ]}
        >
          {Platform.OS === 'web' ? (
            <View pointerEvents="none" style={styles.cardSpecularTop} />
          ) : null}
          <View style={styles.cardHeader}>
            <SectorNodeMark size={40} />
            <Text style={styles.title}>Welcome Back</Text>
            <Text style={styles.subtitle}>
              Sign in to continue competing, solving, and building
            </Text>
          </View>

          {serverError ? (
            <View style={styles.errorBanner}>
              <Text style={styles.serverError}>{serverError}</Text>
            </View>
          ) : null}

          <View style={styles.formStack}>
            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>EMAIL</Text>
                  <View style={[styles.inputShell, errors.email && styles.inputShellError]}>
                    <Icon name="mail" size={16} color={colors.textMuted} />
                    <TextInput
                      placeholder="you@example.com"
                      placeholderTextColor={colors.textMuted}
                      autoCapitalize="none"
                      keyboardType="email-address"
                      value={value}
                      onBlur={onBlur}
                      onChangeText={onChange}
                      style={styles.textInput}
                    />
                  </View>
                  {errors.email?.message ? (
                    <Text style={styles.fieldError}>{errors.email.message}</Text>
                  ) : null}
                </View>
              )}
            />

            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>PASSWORD</Text>
                  <View style={[styles.inputShell, errors.password && styles.inputShellError]}>
                    <Icon name="lock" size={16} color={colors.textMuted} />
                    <TextInput
                      placeholder="Enter your password"
                      placeholderTextColor={colors.textMuted}
                      secureTextEntry={!showPassword}
                      value={value}
                      onBlur={onBlur}
                      onChangeText={onChange}
                      style={styles.textInput}
                    />
                    <Pressable
                      onPress={() => setShowPassword((prev) => !prev)}
                      accessibilityRole="button"
                      accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                      style={styles.eyeBtn}
                    >
                      <Icon
                        name={showPassword ? 'eyeOff' : 'eye'}
                        size={16}
                        color={colors.textSecondary}
                      />
                    </Pressable>
                  </View>
                  {errors.password?.message ? (
                    <Text style={styles.fieldError}>{errors.password.message}</Text>
                  ) : null}
                </View>
              )}
            />

            <Pressable
              onPress={handleSubmit(onSubmit)}
              disabled={isSubmitting}
              accessibilityRole="button"
              accessibilityLabel="Sign In"
              style={({ pressed }) => [
                styles.chromeSubmitBtn,
                pressed && styles.chromeSubmitPressed,
                isSubmitting && styles.chromeSubmitDisabled,
              ]}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#09090B" />
              ) : (
                <>
                  <Text style={styles.chromeSubmitText}>Sign In</Text>
                  <Icon name="chevronRight" size={16} color="#09090B" />
                </>
              )}
            </Pressable>
          </View>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerLabel}>NEW TO CODEARENA</Text>
            <View style={styles.dividerLine} />
          </View>

          <Pressable
            onPress={() => router.push('/(auth)/register' as never)}
            style={styles.secondaryActionBtn}
          >
            <Icon name="user" size={15} color={colors.textSecondary} />
            <Text style={styles.secondaryActionText}>Create an account</Text>
          </Pressable>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  stageRoot: {
    flex: 1,
    backgroundColor: '#09090B',
    position: 'relative',
  },
  backdropScrim: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1,
    backgroundColor: 'rgba(6, 6, 9, 0.56)',
    ...(Platform.OS === 'web'
      ? ({ backdropFilter: 'blur(8px)' } as object)
      : {}),
  },
  topNav: {
    position: 'relative',
    zIndex: 2,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    alignItems: 'flex-start',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.full,
    backgroundColor: 'rgba(17, 17, 21, 0.78)',
    borderWidth: 1,
    borderColor: colors.borderBright,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  backText: {
    color: colors.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  scroll: {
    flex: 1,
    zIndex: 2,
  },
  scrollCenter: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  glassCard: {
    width: '100%',
    maxWidth: 416,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: 'rgba(17, 17, 22, 0.86)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderTopColor: 'rgba(255, 255, 255, 0.26)',
    padding: 26,
    gap: 18,
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(22px)',
          boxShadow:
            '0 28px 72px rgba(0, 0, 0, 0.78), inset 0 1px 0 rgba(255, 255, 255, 0.10)',
        } as object)
      : {}),
  },
  cardSpecularTop: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    height: 1,
    ...(Platform.OS === 'web'
      ? ({
          backgroundImage:
            'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.48) 50%, rgba(255,255,255,0) 100%)',
        } as object)
      : {}),
  },
  cardHeader: {
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.5,
    marginTop: 4,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  errorBanner: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.38)',
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  serverError: {
    color: '#FCA5A5',
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  formStack: {
    gap: 14,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    color: colors.textMuted,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  inputShell: {
    height: 44,
    borderRadius: 10,
    backgroundColor: 'rgba(10, 10, 13, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.11)',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  inputShellError: {
    borderColor: colors.danger,
  },
  textInput: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    paddingVertical: 8,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  eyeBtn: {
    padding: 4,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  fieldError: {
    color: '#FCA5A5',
    fontSize: 11.5,
  },
  chromeSubmitBtn: {
    height: 44,
    borderRadius: 10,
    backgroundColor: '#F4F4F6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
    ...(Platform.OS === 'web'
      ? ({
          cursor: 'pointer',
          backgroundImage: 'linear-gradient(180deg, #FAFAFA 0%, #D4D4D8 100%)',
          boxShadow:
            '0 10px 26px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.85)',
        } as object)
      : {}),
  },
  chromeSubmitPressed: {
    opacity: 0.88,
  },
  chromeSubmitDisabled: {
    opacity: 0.55,
  },
  chromeSubmitText: {
    color: '#09090B',
    fontSize: 14,
    fontWeight: '700',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  secondaryActionBtn: {
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(24, 24, 30, 0.68)',
    borderWidth: 1,
    borderColor: colors.borderBright,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  secondaryActionText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
});
