import React, { useEffect, useRef, useState } from "react";
import { View, Text, TextInput, StyleSheet, Animated, Easing, Platform, Linking, Alert, ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import Svg, { Path } from "react-native-svg";
import { Mail, CheckCircle, Check } from "lucide-react-native";
import Colors from "@/constants/colors";
import PajNtaubPattern from "@/components/onboarding/PajNtaubPattern";
import PillButton from "@/components/onboarding/PillButton";
import HmongLogo from "@/components/onboarding/HmongLogo";
import { Image } from "react-native";
import { useWideWeb } from "@/lib/webSetup";
import BackButton from "@/components/onboarding/BackButton";
import { useOnboarding } from "@/providers/OnboardingProvider";
import { ENROLLMENT_STEPS } from "@/constants/enrollment";
import { useT } from "@/providers/LanguageProvider";
import { useAuth } from "@/providers/AuthProvider";
import { appleSignIn, appleSignInAvailable } from "@/lib/appleSignIn";
import { AppleButton } from "@/components/AppleButton";

/** Public legal pages hosted on our custom domain. */
const LEGAL_BASE = "https://hmongdate.com";
const TERMS_URL = `${LEGAL_BASE}/terms.html`;
const PRIVACY_URL = `${LEGAL_BASE}/privacy.html`;
const COOKIES_URL = `${LEGAL_BASE}/cookies.html`;

function AppleLogo() {
  return (
    <Svg width={17} height={20} viewBox="0 0 814 1000">
      <Path fill="#FFFFFF" d="M788 341c-6 4-108 62-108 190 0 148 130 200 134 202-1 3-21 72-69 142-43 62-88 124-156 124s-86-40-165-40c-77 0-104 41-166 41s-106-57-156-127C44 791 0 669 0 553c0-186 121-285 240-285 63 0 116 42 156 42 38 0 97-44 169-44 27 0 126 2 191 75zM565 167c30-35 51-84 51-133 0-7-1-14-2-19-48 2-106 32-140 72-27 31-53 80-53 130 0 8 1 15 2 18 3 1 9 1 14 1 43 0 97-29 128-69z" />
    </Svg>
  );
}

function GoogleG() {
  return (
    <Svg width={18} height={18} viewBox="0 0 48 48">
      <Path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.8 32.4 29.3 35.5 24 35.5c-6.4 0-11.5-5.1-11.5-11.5S17.6 12.5 24 12.5c2.9 0 5.6 1.1 7.6 2.9l5.7-5.7C33.7 6.3 29.1 4.5 24 4.5 13.2 4.5 4.5 13.2 4.5 24S13.2 43.5 24 43.5 43.5 34.8 43.5 24c0-1.2-.1-2.3-.3-3.5z"/>
      <Path fill="#FF3D00" d="M6.3 14.1l6.6 4.8C14.6 15.3 19 12.5 24 12.5c2.9 0 5.6 1.1 7.6 2.9l5.7-5.7C33.7 6.3 29.1 4.5 24 4.5 16.3 4.5 9.7 8.9 6.3 14.1z"/>
      <Path fill="#4CAF50" d="M24 43.5c5 0 9.6-1.9 13.1-5l-6.1-5c-2 1.4-4.5 2.3-7 2.3-5.3 0-9.8-3.1-11.4-7.5l-6.6 5.1C9.5 39.1 16.1 43.5 24 43.5z"/>
      <Path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4 5.5l6.1 5c3.9-3.6 6.3-9 6.3-14.5 0-1.2-.1-2.3-.3-3.5z"/>
    </Svg>
  );
}

export default function LoginScreen() {
  const { update, data: onb, hydrated, completed } = useOnboarding();
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, resendVerificationEmail, user, emailVerified, reloadUser, signOut } = useAuth();
  const t = useT();
  const wideWeb = useWideWeb();
  // Same size as the landing page logo
  const logoW = Platform.OS === "web" ? Math.min(window.innerWidth * 0.36, 540) : 0;
  const [busy, setBusy] = useState<boolean>(false);
  const { mode: startMode } = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<"signin" | "signup">(startMode === "signup" ? "signup" : "signin");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [emailSent, setEmailSent] = useState<string | null>(null);
  const [resending, setResending] = useState<boolean>(false);
  const [mfaPending, setMfaPending] = useState<boolean>(false);
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 700, useNativeDriver: true, easing: Easing.out(Easing.cubic) }),
      Animated.timing(rise, { toValue: 0, duration: 700, useNativeDriver: true, easing: Easing.out(Easing.cubic) }),
    ]).start();
  }, [fade, rise]);

  // Navigate forward only when a user is present AND verified.
  // Unverified email users get pinned to the "Check your email" screen below.
  useEffect(() => {
    if (!user) return;
    if (!emailVerified) {
      // Show the "Check your email" screen for unverified email users
      if (!emailSent && user.email) setEmailSent(user.email);
      return;
    }
    // Wait until this user's saved profile / sign-up progress has loaded
    if (!hydrated) return;
    if (completed) {
      router.replace("/explore");
      return;
    }
    const step = onb.resumeStep && ENROLLMENT_STEPS.includes(onb.resumeStep) ? onb.resumeStep : "terms";
    router.replace(`/(auth)/${step}` as never);
  }, [user, emailVerified, emailSent, hydrated, completed, onb.resumeStep]);

  // While on the "Check your email" screen, poll Firebase every 3s for verification status.
  useEffect(() => {
    if (!emailSent) return;
    const interval = setInterval(() => {
      reloadUser().catch((e) => console.log("[verify] reload error", e));
    }, 3000);
    return () => clearInterval(interval);
  }, [emailSent, reloadUser]);

  const [appleOk, setAppleOk] = useState<boolean>(false);
  useEffect(() => { void appleSignInAvailable().then(setAppleOk); }, []);
  const onApple = async () => {
    if (busy) return;
    setBusy(true);
    update({ method: "apple" });
    try {
      const res = await appleSignIn();
      if (!res.ok && res.error && res.error !== "Sign-in canceled") Alert.alert("Sign-in failed", res.error);
    } finally {
      setBusy(false);
    }
  };

  const onGoogle = async () => {
    if (busy) return;
    setBusy(true);
    update({ method: "google" });
    try {
      const res = await signInWithGoogle();
      if (!res.ok) {
        if (res.error && res.error !== "Sign-in canceled") {
          Alert.alert("Sign-in failed", res.error);
        }
        return;
      }
      // Navigation handled by the user/emailVerified useEffect above.
    } catch (e) {
      console.log("google login error", e);
      Alert.alert("Sign-in failed", "Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const onEmail = async () => {
    if (busy) return;
    const trimmed = email.trim();
    if (!trimmed || !password) {
      Alert.alert("Required", "Please enter your email and password.");
      return;
    }
    if (!trimmed.includes("@") || !trimmed.includes(".")) {
      Alert.alert("Invalid email", "Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      Alert.alert("Password too short", "Password must be at least 6 characters.");
      return;
    }
    setBusy(true);
    update({ method: "email" });
    let keepBusy = false;
    try {
      if (mode === "signin") {
        const res = await signInWithEmail(trimmed, password);
        if (!res.ok) {
          Alert.alert("Sign-in failed", res.error ?? "Please try again.");
          return;
        }
        // Navigation handled by the user/emailVerified useEffect above:
        // - verified users → /(auth)/terms
        // - unverified email users → "Check your email" screen
      } else {
        const res = await signUpWithEmail(trimmed, password);
        if (!res.ok) {
          Alert.alert("Sign-up failed", res.error ?? "Please try again.");
          return;
        }
        if (res.emailConfirmationRequired) {
          setEmailSent(trimmed);
        }
        // Navigation handled by the user/emailVerified useEffect above.
      }
    } catch (e) {
      console.log("email auth error", e);
      Alert.alert("Something went wrong", "Please try again.");
    } finally {
      if (!keepBusy) setBusy(false);
    }
  };

  const onResend = async () => {
    if (resending || !emailSent) return;
    setResending(true);
    try {
      const res = await resendVerificationEmail();
      if (!res.ok) {
        Alert.alert("Couldn't resend", res.error ?? "Please try again.");
      } else {
        Alert.alert(t("emailSent"), t("checkEmailHint"));
      }
    } catch (e) {
      console.log("resend error", e);
    } finally {
      setResending(false);
    }
  };

  const onBackToSignIn = async () => {
    // Sign out so the user can use the form again (otherwise our useEffect
    // would just pin them back to the verify screen).
    try {
      await signOut();
    } catch (e) {
      console.log("[verify] signOut error", e);
    }
    setEmailSent(null);
    setMode("signin");
  };

  const toggleMode = () => {
    setMode((p) => (p === "signin" ? "signup" : "signin"));
  };

  if (emailSent) {
    const subText = t("checkEmailSub").replace("{email}", emailSent);
    return (
      <View style={s.root} testID="verify-email-screen">
        <LinearGradient colors={[Colors.indigo, "#3c0a24", Colors.crimson]} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
        <PajNtaubPattern opacity={0.08} color={Colors.gold} />
        <SafeAreaView style={s.safe}>
          <View style={s.backRow}>
            <BackButton tint="light" />
          </View>
          <View style={s.verifyCenter}>
            <View style={s.verifyIconWrap}>
              <CheckCircle size={56} color={Colors.gold} />
            </View>
            <Text style={s.verifyTitle}>{t("checkEmailTitle")}</Text>
            <Text style={s.verifySub}>{subText}</Text>
            <Text style={s.verifyHint}>{t("checkEmailHint")}</Text>
            <Text style={s.verifySpamNote}>{t("checkEmailSpamNote")}</Text>
            <View style={s.verifyWaiting}>
              <ActivityIndicator size="small" color={Colors.gold} />
              <Text style={s.verifyWaitingText}>{t("checkingVerification")}</Text>
            </View>
            <PillButton
              label={resending ? "Sending…" : t("resendEmail")}
              onPress={onResend}
              variant="dark"
              testID="resend-email"
            />
            <PressableText
              label={t("backToSignIn")}
              onPress={onBackToSignIn}
            />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={s.root} testID="login-screen">
      <LinearGradient colors={[Colors.indigo, "#3c0a24", Colors.crimson]} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
      <PajNtaubPattern opacity={0.08} color={Colors.gold} />
      <SafeAreaView style={s.safe}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
          keyboardVerticalOffset={0}
        >
          <ScrollView
            contentContainerStyle={[{ flexGrow: 1, paddingBottom: 24 }, wideWeb && s.wideWrap]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={s.backRow}>
              <BackButton tint="light" />
            </View>
            <Animated.View style={[s.top, { opacity: fade, transform: [{ translateY: rise }] }]}>
              {wideWeb ? (
                <Image source={{ uri: "/landing/logo.webp" }} style={{ width: logoW, height: logoW / 4.08, marginBottom: 18 }} resizeMode="contain" accessibilityLabel="Hmong Date" testID="hmongdate-logo" />
              ) : <HmongLogo fullWidth />}
              <Text
                style={[s.tag, wideWeb && { marginTop: 0 }]}
                numberOfLines={2}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                Where Hmong Hearts Meet and Real Connections Begin
              </Text>
            </Animated.View>

            <View style={[s.middle, wideWeb && s.wideForm]}>
              <Animated.View style={[s.emailBox, { opacity: fade }]}>
                <TextInput
                  style={s.input}
                  placeholder={t("emailPlaceholder")}
                  placeholderTextColor="rgba(245,240,235,0.35)"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  autoComplete="email"
                  editable={!busy}
                  testID="email-input"
                />
                {/*
                  Password field. Mounts a fresh TextInput each time showPassword
                  toggles — the `key` forces React to tear down the previous node
                  so Android's keyboard autofill never masks typed text in the
                  "visible" state.
                */}
                <TextInput
                  key={showPassword ? "pw-visible" : "pw-secure"}
                  style={s.input}
                  placeholder={t("passwordPlaceholder")}
                  placeholderTextColor="rgba(245,240,235,0.35)"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  textContentType={showPassword ? "none" : "password"}
                  autoComplete={showPassword ? "off" : "password"}
                  importantForAutofill={showPassword ? "no" : "yes"}
                  editable={!busy}
                  testID="password-input"
                />
                <Pressable
                  style={s.showPwRow}
                  onPress={() => setShowPassword((v) => !v)}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  testID="toggle-show-password"
                >
                  <View style={[s.checkbox, showPassword && s.checkboxOn]}>
                    {showPassword && <Check size={13} color="#fff" />}
                  </View>
                  <Text style={s.showPwLabel}>{t("showPassword")}</Text>
                </Pressable>
                {mfaPending ? (
                  <View style={{ alignItems: "center", gap: 12 }}>
                    <ActivityIndicator size="small" color={Colors.gold} />
                    <Text style={{ color: "rgba(245,240,235,0.8)", fontSize: 15, textAlign: "center" }}>
                      Complete two-factor verification in your browser, then return here.
                    </Text>
                  </View>
                ) : (
                  <>
                    <PillButton
                      label={busy ? "Please wait…" : mode === "signin" ? t("loginEmail") : t("registerEmail")}
                      onPress={onEmail}
                      variant="primary"
                      left={busy ? <ActivityIndicator size="small" color="#FFF" /> : <Mail size={18} color="#FFF" />}
                      testID="continue-email"
                    />
                    <PillButton
                      label={mode === "signin" ? t("newHereRegister") : t("haveAccount")}
                      onPress={toggleMode}
                      variant="dark"
                      testID="toggle-mode"
                    />
                  </>
                )}
              </Animated.View>
            </View>

            <Animated.View style={[s.bottom, wideWeb && s.wideForm, { opacity: fade }]}>
              <View style={s.dividerRow}>
                <View style={s.dividerLine} />
                <Text style={s.dividerText}>or</Text>
                <View style={s.dividerLine} />
              </View>
              <PillButton
                label={busy ? "Signing in…" : t("continueWithGoogle")}
                onPress={onGoogle}
                variant="dark"
                left={busy ? <ActivityIndicator size="small" color={Colors.offwhite} /> : <GoogleG />}
                testID="continue-google"
              />
              {appleOk && Platform.OS === "ios" ? <AppleButton onPress={() => void onApple()} /> : null}
              {appleOk && Platform.OS !== "ios" ? (
                <View style={{ marginTop: 12 }}>
                  <PillButton label="Continue with Apple" onPress={() => void onApple()} variant="dark" left={<AppleLogo />} testID="continue-apple" />
                </View>
              ) : null}
              <Text style={s.fine}>
                By tapping Continue you agree to our{" "}
                <Text style={s.link} onPress={() => Linking.openURL(TERMS_URL).catch(() => {})}>Terms</Text>
                . Learn how we process your data in our{" "}
                <Text style={s.link} onPress={() => Linking.openURL(PRIVACY_URL).catch(() => {})}>Privacy Policy</Text>
                {" "}and{" "}
                <Text style={s.link} onPress={() => Linking.openURL(COOKIES_URL).catch(() => {})}>Cookie Policy</Text>.
              </Text>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

function PressableText({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const [pressed, setPressed] = useState(false);
  return (
    <Text
      style={[s.toggle, pressed && { opacity: 0.6 }]}
      onPress={disabled ? undefined : onPress}
      onPressIn={disabled ? undefined : () => setPressed(true)}
      onPressOut={disabled ? undefined : () => setPressed(false)}
      suppressHighlighting
    >
      {label}
    </Text>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.indigo },
  safe: { flex: 1, paddingHorizontal: 24 },
  backRow: { paddingTop: 4, marginLeft: -4 },
  top: { alignItems: "center", paddingTop: 10, gap: 0, paddingHorizontal: 8 },
  // Responsive: numberOfLines=2 + adjustsFontSizeToFit shrink the line on small
  // phones so the tagline never collides with the email field below it.
  tag: {
    fontSize: 15,
    color: "rgba(245,240,235,0.85)",
    fontStyle: "italic" as const,
    marginTop: -32,
    textAlign: "center" as const,
    paddingHorizontal: 20,
    lineHeight: 20,
  },
  middle: { paddingTop: 20, paddingBottom: 20 },
  wideWrap: { justifyContent: "center", alignItems: "center", paddingTop: 30 },
  wideForm: { width: "100%", maxWidth: 400 },
  emailBox: {
    gap: 12,
  },
  input: {
    backgroundColor: "rgba(255,255,255,0.09)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 14,
    fontSize: 16,
    color: Colors.offwhite,
    fontWeight: "500" as const,
  },
  showPwRow: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 10,
    paddingVertical: 2,
    marginTop: -4,
    marginBottom: 2,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: "rgba(245,240,235,0.5)",
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  checkboxOn: {
    backgroundColor: Colors.gold,
    borderColor: Colors.gold,
  },
  showPwLabel: {
    color: "rgba(245,240,235,0.78)",
    fontSize: 13.5,
    fontWeight: "600" as const,
  },
  pwWrap: { position: "relative", justifyContent: "center" as const },
  toggle: {
    color: Colors.gold,
    fontSize: 13.5,
    fontWeight: "600" as const,
    textAlign: "center",
    paddingVertical: 6,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "rgba(255,255,255,0.15)",
  },
  dividerText: {
    color: "rgba(245,240,235,0.4)",
    fontSize: 13,
    fontWeight: "600" as const,
  },
  bottom: { paddingBottom: 20, gap: 10 },
  fine: { color: "rgba(245,240,235,0.62)", fontSize: 11.5, textAlign: "center", marginTop: 18, lineHeight: 17 },
  link: { color: Colors.gold, fontWeight: "600" as const },
  // Email verification screen
  verifyCenter: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
    gap: 12,
  },
  verifyIconWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: "rgba(212,175,55,0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  verifyTitle: {
    fontSize: 26,
    fontWeight: "700" as const,
    color: Colors.offwhite,
    textAlign: "center",
  },
  verifySub: {
    fontSize: 16,
    color: "rgba(245,240,235,0.85)",
    textAlign: "center",
    lineHeight: 22,
  },
  verifyHint: {
    fontSize: 14,
    color: "rgba(245,240,235,0.5)",
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: 8,
  },
  verifySpamNote: {
    fontSize: 13,
    color: Colors.gold,
    textAlign: "center" as const,
    lineHeight: 18,
    paddingHorizontal: 20,
    fontStyle: "italic" as const,
    marginTop: 2,
  },
  verifyWaiting: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 4,
    marginBottom: 8,
  },
  verifyWaitingText: {
    fontSize: 14,
    color: Colors.gold,
    fontWeight: "500" as const,
  },
});
