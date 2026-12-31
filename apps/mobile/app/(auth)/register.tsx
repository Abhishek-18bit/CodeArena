import { ApiClientError } from '@codearena/api-client';
import { RoleName } from '@codearena/shared-types';
import {
  EMAIL_OTP_REGEX,
  maskEmail,
  registerStartSchema,
  type RegisterFormValues,
} from '@codearena/validation';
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

export default function RegisterScreen() {
  const router = useRouter();
  const setSession = useAuthStore((state) => state.setSession);
  const [serverError, setServerError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [otpStep, setOtpStep] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');
  const [maskedPendingEmail, setMaskedPendingEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpSubmitting, setOtpSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const reducedMotion =
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  const backdropFade = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const cardSlide = useRef(new Animated.Value(reducedMotion ? 0 : 18)).current;
  const cardScale = useRef(new Animated.Value(reducedMotion ? 1 : 0.965)).current;
  const roleAnim = useRef(new Animated.Value(0)).current;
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
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerStartSchema),
    defaultValues: { name: '', email: '', password: '', role: RoleName.STUDENT },
  });

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const watchedRole = watch('role');
  useEffect(() => {
    const toVal = watchedRole === RoleName.TEACHER ? 1 : 0;
    if (reducedMotion) {
      roleAnim.setValue(toVal);
      return;
    }
    Animated.timing(roleAnim, {
      toValue: toVal,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [reducedMotion, roleAnim, watchedRole]);

  const roleThumbLeft = roleAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '50%'],
  });

  async function onSubmit(values: RegisterFormValues) {
    setServerError(null);
    setInfoNotice(null);
    setOtpError(null);
    try {
      const parsed = registerStartSchema.parse(values);
      const response = await apiClient.auth.startRegister(parsed);
      setPendingEmail(response.data.email);
      setMaskedPendingEmail(response.data.maskedEmail || maskEmail(response.data.email));
      setResendCooldown(response.data.resendCooldownSeconds ?? 60);
      setOtpCode('');
      setOtpStep(true);
      setInfoNotice('A 6-digit verification code has been sent to your Gmail.');
    } catch (err) {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to reach server. Please try again.');
      }
    }
  }

  async function onVerifyOtp() {
    setServerError(null);
    setInfoNotice(null);
    setOtpError(null);

    const trimmedOtp = otpCode.trim();
    if (!EMAIL_OTP_REGEX.test(trimmedOtp)) {
      setOtpError('Enter the 6-digit numeric verification code');
      return;
    }

    setOtpSubmitting(true);
    try {
      const response = await apiClient.auth.verifyOtp({
        email: pendingEmail,
        otp: trimmedOtp,
      });
      await setSession(response.data);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to reach server. Please try again.');
      }
    } finally {
      setOtpSubmitting(false);
    }
  }

  async function onResendOtp() {
    if (resendCooldown > 0 || resending || !pendingEmail) return;
    setServerError(null);
    setInfoNotice(null);
    setOtpError(null);
    setResending(true);
    try {
      const response = await apiClient.auth.resendOtp({ email: pendingEmail });
      setResendCooldown(response.data.resendCooldownSeconds ?? 60);
      setOtpCode('');
      setInfoNotice('A new 6-digit code has been sent to your Gmail.');
    } catch (err) {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to reach server. Please try again.');
      }
    } finally {
      setResending(false);
    }
  }

  function handleChangeEmail() {
    setOtpStep(false);
    setOtpCode('');
    setOtpError(null);
    setServerError(null);
    setInfoNotice(null);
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
            <Text style={styles.title}>{otpStep ? 'Verify Your Gmail' : 'Create Account'}</Text>
            <Text style={styles.subtitle}>
              {otpStep
                ? `Enter the 6-digit code sent to ${maskedPendingEmail || maskEmail(pendingEmail)}`
                : 'Join CodeArena with your @gmail.com address'}
            </Text>
          </View>

          {serverError ? (
            <View style={styles.errorBanner}>
              <Text style={styles.serverError}>{serverError}</Text>
            </View>
          ) : null}

          {infoNotice ? (
            <View style={styles.infoBanner}>
              <Text style={styles.infoNotice}>{infoNotice}</Text>
            </View>
          ) : null}

          {otpStep ? (
            <View style={styles.formStack}>
              <View style={styles.otpHintCard}>
                <Icon name="mail" size={16} color={colors.textSecondary} />
                <View style={styles.otpHintCopy}>
                  <Text style={styles.otpHintTitle}>
                    {maskedPendingEmail || maskEmail(pendingEmail)}
                  </Text>
                  <Text style={styles.otpHintMeta}>
                    Code expires in 10 minutes · Max 5 attempts
                  </Text>
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>6-DIGIT VERIFICATION CODE</Text>
                <View style={[styles.inputShell, otpError && styles.inputShellError]}>
                  <Icon name="lock" size={16} color={colors.textMuted} />
                  <TextInput
                    placeholder="123456"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="number-pad"
                    maxLength={6}
                    autoComplete="one-time-code"
                    textContentType="oneTimeCode"
                    value={otpCode}
                    onChangeText={(text) => {
                      setOtpCode(text.replace(/\D/g, '').slice(0, 6));
                      if (otpError) setOtpError(null);
                    }}
                    style={[styles.textInput, styles.otpInput]}
                  />
                </View>
                {otpError ? <Text style={styles.fieldError}>{otpError}</Text> : null}
              </View>

              <Pressable
                onPress={onVerifyOtp}
                disabled={otpSubmitting}
                accessibilityRole="button"
                accessibilityLabel="Verify and create account"
                style={({ pressed }) => [
                  styles.chromeSubmitBtn,
                  pressed && styles.chromeSubmitPressed,
                  otpSubmitting && styles.chromeSubmitDisabled,
                ]}
              >
                {otpSubmitting ? (
                  <ActivityIndicator color="#09090B" />
                ) : (
                  <>
                    <Text style={styles.chromeSubmitText}>Verify & Create Account</Text>
                    <Icon name="chevronRight" size={16} color="#09090B" />
                  </>
                )}
              </Pressable>

              <View style={styles.otpActionsRow}>
                <Pressable
                  onPress={onResendOtp}
                  disabled={resendCooldown > 0 || resending}
                  accessibilityRole="button"
                  accessibilityLabel="Resend OTP"
                  style={({ pressed }) => [
                    styles.secondaryLinkBtn,
                    (resendCooldown > 0 || resending) && styles.secondaryLinkDisabled,
                    pressed && styles.chromeSubmitPressed,
                  ]}
                >
                  <Text style={styles.secondaryLinkText}>
                    {resending
                      ? 'Sending...'
                      : resendCooldown > 0
                        ? `Resend OTP in ${resendCooldown}s`
                        : 'Resend OTP'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleChangeEmail}
                  accessibilityRole="button"
                  accessibilityLabel="Use a different Gmail"
                  style={styles.secondaryLinkBtn}
                >
                  <Icon name="chevronLeft" size={13} color={colors.textSecondary} />
                  <Text style={styles.secondaryLinkMuted}>Change Gmail</Text>
                </Pressable>
              </View>
            </View>
          ) : (
          <View style={styles.formStack}>
            <Controller
              control={control}
              name="role"
              render={({ field: { onChange, value } }) => (
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>I AM SIGNING UP AS</Text>
                  <View style={styles.roleRow}>
                    <View style={styles.roleInner}>
                      <Animated.View
                        pointerEvents="none"
                        style={[styles.roleThumb, { left: roleThumbLeft }]}
                      />
                      {[
                        { label: 'Student', value: RoleName.STUDENT },
                        { label: 'Teacher', value: RoleName.TEACHER },
                      ].map((option) => {
                        const active = value === option.value;
                        return (
                          <Pressable
                            key={option.value}
                            onPress={() => onChange(option.value)}
                            style={styles.rolePill}
                          >
                            <Text style={[styles.roleText, active && styles.roleTextActive]}>
                              {option.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                </View>
              )}
            />

            <Controller
              control={control}
              name="name"
              render={({ field: { onChange, onBlur, value } }) => (
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>FULL NAME</Text>
                  <View style={[styles.inputShell, errors.name && styles.inputShellError]}>
                    <Icon name="user" size={16} color={colors.textMuted} />
                    <TextInput
                      placeholder="Abhishek Kumar"
                      placeholderTextColor={colors.textMuted}
                      value={value}
                      onBlur={onBlur}
                      onChangeText={onChange}
                      style={styles.textInput}
                    />
                  </View>
                  {errors.name?.message ? (
                    <Text style={styles.fieldError}>{errors.name.message}</Text>
                  ) : null}
                </View>
              )}
            />

            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>GMAIL ADDRESS</Text>
                  <View style={[styles.inputShell, errors.email && styles.inputShellError]}>
                    <Icon name="mail" size={16} color={colors.textMuted} />
                    <TextInput
                      placeholder="you@gmail.com"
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
                  ) : (
                    <Text style={styles.fieldHelper}>Only @gmail.com addresses are allowed</Text>
                  )}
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
                      placeholder="8+ chars, A-Z, a-z, 0-9"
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
              accessibilityLabel="Send Verification Code"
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
                  <Text style={styles.chromeSubmitText}>Send Verification Code</Text>
                  <Icon name="chevronRight" size={16} color="#09090B" />
                </>
              )}
            </Pressable>
          </View>
          )}

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerLabel}>ALREADY REGISTERED</Text>
            <View style={styles.dividerLine} />
          </View>

          <Pressable
            onPress={() => router.push('/(auth)/login' as never)}
            style={styles.secondaryActionBtn}
          >
            <Text style={styles.secondaryActionText}>Sign in instead</Text>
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
    maxWidth: 432,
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
    gap: 13,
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
  roleRow: {
    height: 38,
    padding: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.11)',
    backgroundColor: 'rgba(10, 10, 13, 0.88)',
  },
  roleInner: {
    flex: 1,
    position: 'relative',
    flexDirection: 'row',
  },
  roleThumb: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: '50%',
    borderRadius: 8,
    backgroundColor: colors.primary,
  },
  rolePill: {
    flex: 1,
    zIndex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  roleText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  roleTextActive: {
    color: '#09090B',
    fontWeight: '700',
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
  fieldHelper: {
    color: colors.textMuted,
    fontSize: 11,
  },
  infoBanner: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.34)',
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  infoNotice: {
    color: '#A7F3D0',
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  otpHintCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(27, 27, 31, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  otpHintCopy: {
    flex: 1,
    gap: 2,
  },
  otpHintTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  otpHintMeta: {
    color: colors.textMuted,
    fontSize: 11.5,
  },
  otpInput: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 6,
  },
  otpActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  secondaryLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  secondaryLinkDisabled: {
    opacity: 0.5,
  },
  secondaryLinkText: {
    color: colors.text,
    fontSize: 12.5,
    fontWeight: '600',
  },
  secondaryLinkMuted: {
    color: colors.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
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
