import { ApiClientError } from '@codearena/api-client';
import { RoleName } from '@codearena/shared-types';
import {
  loginSchema,
  registerSchema,
  type LoginInput,
  type RegisterFormValues,
} from '@codearena/validation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { apiClient } from '../../lib/api';
import { useAuthStore } from '../../stores/auth.store';
import { colors, radius } from '../../theme/tokens';
import { Icon } from '../ui/Icons';
import { SectorNodeMark } from '../ui/SectorNodeMark';

export type AuthModalTab = 'login' | 'register';

interface LandingAuthModalProps {
  visible: boolean;
  activeTab: AuthModalTab;
  onTabChange: (tab: AuthModalTab) => void;
  onClose: () => void;
}

export function LandingAuthModal({
  visible,
  activeTab,
  onTabChange,
  onClose,
}: LandingAuthModalProps) {
  const setSession = useAuthStore((s) => s.setSession);
  const [rendered, setRendered] = useState(visible);
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPass, setShowPass] = useState(false);

  const reducedMotion =
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  const overlayAnim = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const tabAnim = useRef(new Animated.Value(activeTab === 'register' ? 1 : 0)).current;
  const roleAnim = useRef(new Animated.Value(0)).current;

  const loginForm = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const registerForm = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '', role: RoleName.STUDENT },
  });

  useEffect(() => {
    if (visible) {
      setRendered(true);
      setServerError(null);
      if (reducedMotion) {
        overlayAnim.setValue(1);
        return;
      }
      Animated.timing(overlayAnim, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
    } else if (rendered) {
      if (reducedMotion) {
        overlayAnim.setValue(0);
        setRendered(false);
        return;
      }
      Animated.timing(overlayAnim, {
        toValue: 0,
        duration: 210,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: false,
      }).start(({ finished }) => {
        if (finished) setRendered(false);
      });
    }
  }, [overlayAnim, reducedMotion, rendered, visible]);

  useEffect(() => {
    setServerError(null);
    if (reducedMotion) {
      tabAnim.setValue(activeTab === 'register' ? 1 : 0);
      return;
    }
    Animated.timing(tabAnim, {
      toValue: activeTab === 'register' ? 1 : 0,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [activeTab, reducedMotion, tabAnim]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, visible]);

  const roleValue = registerForm.watch('role');
  useEffect(() => {
    const toVal = roleValue === RoleName.TEACHER ? 1 : 0;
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
  }, [reducedMotion, roleAnim, roleValue]);

  async function submitLogin(values: LoginInput) {
    setServerError(null);
    try {
      const response = await apiClient.auth.login(values);
      await setSession(response.data);
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError) setServerError(err.message);
      else setServerError('Unable to reach server. Please try again.');
    }
  }

  async function submitRegister(values: RegisterFormValues) {
    setServerError(null);
    try {
      const parsed = registerSchema.parse(values);
      const response = await apiClient.auth.register(parsed);
      await setSession(response.data);
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError) setServerError(err.message);
      else setServerError('Unable to reach server. Please try again.');
    }
  }

  if (!rendered) return null;

  const translateY = overlayAnim.interpolate({ inputRange: [0, 1], outputRange: [18, 0] });
  const cardScale = overlayAnim.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] });
  const cardOpacity = overlayAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const tabThumbLeft = tabAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '50%'],
  });
  const roleThumbLeft = roleAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '50%'],
  });
  const loginCrossOpacity = tabAnim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.25, 0] });
  const regCrossOpacity = tabAnim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0.25, 1] });

  return (
    <Modal visible={rendered} transparent animationType="none" onRequestClose={onClose}>
      <Animated.View style={[styles.backdrop, { opacity: overlayAnim }]}>
        <Pressable
          accessibilityLabel="Close authentication modal"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />

        <ScrollView
          style={styles.modalScroll}
          contentContainerStyle={styles.modalScrollCenter}
          keyboardShouldPersistTaps="handled"
        >
          <Animated.View
            style={[
              styles.cardShell,
              {
                opacity: cardOpacity,
                transform: [
                  ...(Platform.OS === 'web' ? ([{ perspective: 1100 }] as never[]) : []),
                  { translateY },
                  { scale: cardScale },
                ],
              },
            ]}
          >
            {Platform.OS === 'web' ? (
              <View pointerEvents="none" style={styles.cardSpecularTop} />
            ) : null}

            <View style={styles.modalHeaderRow}>
              <View style={styles.brandBadge}>
                <SectorNodeMark size={26} />
                <Text style={styles.brandTitle}>CodeArena</Text>
              </View>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close modal"
                style={styles.closeBtn}
              >
                <Icon name="close" size={15} color={colors.textSecondary} />
              </Pressable>
            </View>

            {/* Crossfade Tab Switcher: Welcome Back / Create Account */}
            <View style={styles.tabRail}>
              <View style={styles.railInner}>
                <Animated.View
                  pointerEvents="none"
                  style={[styles.tabThumb, { left: tabThumbLeft }]}
                />
                {(['login', 'register'] as AuthModalTab[]).map((tabKey) => {
                  const active = activeTab === tabKey;
                  return (
                    <Pressable
                      key={tabKey}
                      onPress={() => onTabChange(tabKey)}
                      style={styles.tabBtn}
                    >
                      <Text style={[styles.tabBtnText, active && styles.tabBtnTextActive]}>
                        {tabKey === 'login' ? 'Welcome Back' : 'Create Account'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.copyBlock}>
              <Text style={styles.cardTitle}>
                {activeTab === 'login' ? 'Welcome Back' : 'Create Account'}
              </Text>
              <Text style={styles.cardSub}>
                {activeTab === 'login'
                  ? 'Sign in to continue solving, competing, and tracking your ELO'
                  : 'Join as a Student or Teacher in one unified coding workspace'}
              </Text>
            </View>

            {serverError ? (
              <View style={styles.errorBanner}>
                <Text style={styles.serverError}>{serverError}</Text>
              </View>
            ) : null}

            {activeTab === 'login' ? (
              <Animated.View style={[styles.formStack, { opacity: loginCrossOpacity }]}>
                <Controller
                  control={loginForm.control}
                  name="email"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>EMAIL</Text>
                      <View
                        style={[
                          styles.inputShell,
                          loginForm.formState.errors.email && styles.inputShellError,
                        ]}
                      >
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
                      {loginForm.formState.errors.email?.message ? (
                        <Text style={styles.fieldError}>
                          {loginForm.formState.errors.email.message}
                        </Text>
                      ) : null}
                    </View>
                  )}
                />

                <Controller
                  control={loginForm.control}
                  name="password"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>PASSWORD</Text>
                      <View
                        style={[
                          styles.inputShell,
                          loginForm.formState.errors.password && styles.inputShellError,
                        ]}
                      >
                        <Icon name="lock" size={16} color={colors.textMuted} />
                        <TextInput
                          placeholder="Enter your password"
                          placeholderTextColor={colors.textMuted}
                          secureTextEntry={!showPass}
                          value={value}
                          onBlur={onBlur}
                          onChangeText={onChange}
                          style={styles.textInput}
                        />
                        <Pressable
                          onPress={() => setShowPass((p) => !p)}
                          accessibilityRole="button"
                          accessibilityLabel={showPass ? 'Hide password' : 'Show password'}
                          style={styles.eyeBtn}
                        >
                          <Icon
                            name={showPass ? 'eyeOff' : 'eye'}
                            size={16}
                            color={colors.textSecondary}
                          />
                        </Pressable>
                      </View>
                      {loginForm.formState.errors.password?.message ? (
                        <Text style={styles.fieldError}>
                          {loginForm.formState.errors.password.message}
                        </Text>
                      ) : null}
                    </View>
                  )}
                />

                <Pressable
                  onPress={loginForm.handleSubmit(submitLogin)}
                  disabled={loginForm.formState.isSubmitting}
                  accessibilityRole="button"
                  accessibilityLabel="Sign In"
                  style={({ pressed }) => [
                    styles.chromeSubmitBtn,
                    pressed && styles.chromeSubmitPressed,
                    loginForm.formState.isSubmitting && styles.chromeSubmitDisabled,
                  ]}
                >
                  {loginForm.formState.isSubmitting ? (
                    <ActivityIndicator color="#09090B" />
                  ) : (
                    <>
                      <Text style={styles.chromeSubmitText}>Sign In</Text>
                      <Icon name="chevronRight" size={16} color="#09090B" />
                    </>
                  )}
                </Pressable>
              </Animated.View>
            ) : (
              <Animated.View style={[styles.formStack, { opacity: regCrossOpacity }]}>
                <Controller
                  control={registerForm.control}
                  name="role"
                  render={({ field: { onChange, value } }) => (
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>I AM SIGNING UP AS</Text>
                      <View style={styles.roleRail}>
                        <View style={styles.railInner}>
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
                                style={styles.roleBtn}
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
                  control={registerForm.control}
                  name="name"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>FULL NAME</Text>
                      <View
                        style={[
                          styles.inputShell,
                          registerForm.formState.errors.name && styles.inputShellError,
                        ]}
                      >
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
                      {registerForm.formState.errors.name?.message ? (
                        <Text style={styles.fieldError}>
                          {registerForm.formState.errors.name.message}
                        </Text>
                      ) : null}
                    </View>
                  )}
                />

                <Controller
                  control={registerForm.control}
                  name="email"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>EMAIL</Text>
                      <View
                        style={[
                          styles.inputShell,
                          registerForm.formState.errors.email && styles.inputShellError,
                        ]}
                      >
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
                      {registerForm.formState.errors.email?.message ? (
                        <Text style={styles.fieldError}>
                          {registerForm.formState.errors.email.message}
                        </Text>
                      ) : null}
                    </View>
                  )}
                />

                <Controller
                  control={registerForm.control}
                  name="password"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>PASSWORD</Text>
                      <View
                        style={[
                          styles.inputShell,
                          registerForm.formState.errors.password && styles.inputShellError,
                        ]}
                      >
                        <Icon name="lock" size={16} color={colors.textMuted} />
                        <TextInput
                          placeholder="Minimum 8 characters"
                          placeholderTextColor={colors.textMuted}
                          secureTextEntry={!showPass}
                          value={value}
                          onBlur={onBlur}
                          onChangeText={onChange}
                          style={styles.textInput}
                        />
                        <Pressable
                          onPress={() => setShowPass((p) => !p)}
                          accessibilityRole="button"
                          accessibilityLabel={showPass ? 'Hide password' : 'Show password'}
                          style={styles.eyeBtn}
                        >
                          <Icon
                            name={showPass ? 'eyeOff' : 'eye'}
                            size={16}
                            color={colors.textSecondary}
                          />
                        </Pressable>
                      </View>
                      {registerForm.formState.errors.password?.message ? (
                        <Text style={styles.fieldError}>
                          {registerForm.formState.errors.password.message}
                        </Text>
                      ) : null}
                    </View>
                  )}
                />

                <Pressable
                  onPress={registerForm.handleSubmit(submitRegister)}
                  disabled={registerForm.formState.isSubmitting}
                  accessibilityRole="button"
                  accessibilityLabel="Create Account"
                  style={({ pressed }) => [
                    styles.chromeSubmitBtn,
                    pressed && styles.chromeSubmitPressed,
                    registerForm.formState.isSubmitting && styles.chromeSubmitDisabled,
                  ]}
                >
                  {registerForm.formState.isSubmitting ? (
                    <ActivityIndicator color="#09090B" />
                  ) : (
                    <>
                      <Text style={styles.chromeSubmitText}>Create Account</Text>
                      <Icon name="chevronRight" size={16} color="#09090B" />
                    </>
                  )}
                </Pressable>
              </Animated.View>
            )}
          </Animated.View>
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(4, 4, 7, 0.72)',
    ...(Platform.OS === 'web'
      ? ({ backdropFilter: 'blur(20px)' } as object)
      : {}),
  },
  modalScroll: {
    flex: 1,
  },
  modalScrollCenter: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  cardShell: {
    width: '100%',
    maxWidth: 432,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: 'rgba(17, 17, 22, 0.90)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.13)',
    borderTopColor: 'rgba(255, 255, 255, 0.28)',
    padding: 24,
    gap: 16,
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(24px)',
          boxShadow: '0 32px 84px rgba(0, 0, 0, 0.82), inset 0 1px 0 rgba(255, 255, 255, 0.10)',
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
            'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.52) 50%, rgba(255,255,255,0) 100%)',
        } as object)
      : {}),
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandTitle: {
    color: '#F4F4F6',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: colors.borderBright,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  tabRail: {
    height: 38,
    padding: 3,
    borderRadius: 10,
    backgroundColor: 'rgba(9, 9, 12, 0.92)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  railInner: {
    flex: 1,
    position: 'relative',
    flexDirection: 'row',
  },
  tabThumb: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: '50%',
    borderRadius: 8,
    backgroundColor: '#232329',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}),
  },
  tabBtnText: {
    color: colors.textMuted,
    fontSize: 12.5,
    fontWeight: '600',
  },
  tabBtnTextActive: {
    color: '#FFFFFF',
  },
  copyBlock: {
    gap: 4,
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.45,
  },
  cardSub: {
    color: colors.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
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
  roleRail: {
    height: 38,
    padding: 3,
    borderRadius: 10,
    backgroundColor: 'rgba(9, 9, 12, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.11)',
  },
  roleThumb: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: '50%',
    borderRadius: 8,
    backgroundColor: colors.primary,
  },
  roleBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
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
    backgroundColor: 'rgba(10, 10, 13, 0.9)',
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
          boxShadow: '0 10px 26px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.85)',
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
});
