import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform, ActivityIndicator, Alert, Linking, Image } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { X, Check, Flame, Crown, Sparkles } from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { UNLIMITED_FEATURES } from "@/constants/plan";
import Colors from "@/constants/colors";
import { useT } from "@/providers/LanguageProvider";
import { useTier } from "@/providers/TierProvider";
import { PLAY_STORE_URL } from "@/lib/invite";

const WEB = Platform.OS === "web";
const STORE = Platform.OS === "ios" ? "Apple ID" : WEB ? "card" : "Google Play";

type Perk = { label: string; desc?: string };

export default function SubscriptionScreen() {
  const ins = useSafeAreaInsets();
  const router = useRouter();
  const t = useT();
  const { isPaid, hasStoreSub, subEndsAt, priceReady, priceLabel, purchaseUnlimited, restorePurchases, manageSubscription, storeName } = useTier();
  const [busy, setBusy] = useState<"buy" | "restore" | null>(null);

  const PERKS: Perk[] = UNLIMITED_FEATURES.map((label) => ({ label }));

  const buy = async () => {
    if (busy) return;
    setBusy("buy");
    try {
      const res = await purchaseUnlimited();
      if (res.ok) {
        Alert.alert(
          "You're in!",
          "Unlimited unlocked! Enjoy 💛",
          [{ text: "OK", onPress: () => router.back() }]
        );
      } else if (res.cancelled && res.error) {
        Alert.alert("Monthly price updated", res.error);
      } else if (!res.cancelled) {
        Alert.alert("Purchase failed", res.error ?? "Please try again.");
      }
    } finally {
      setBusy(null);
    }
  };

  const restore = async () => {
    if (busy) return;
    setBusy("restore");
    try {
      const res = await restorePurchases();
      if (!res.ok) {
        Alert.alert("Restore failed", res.error ?? "Please try again later.");
      } else if (res.entitled) {
        Alert.alert("Restored!", "Your Unlimited subscription is active again.");
      } else {
        Alert.alert("Nothing to restore", "No active Unlimited subscription was found on this store account.");
      }
    } finally {
      setBusy(null);
    }
  };

  const manageInStore = async () => {
    if (await manageSubscription()) return;
    Alert.alert(
      "Couldn't open it",
      storeName === "Google Play"
        ? "Open the Google Play Store → Menu → Payments & subscriptions → Subscriptions to manage Hmong Date Unlimited."
        : storeName === "the App Store"
          ? "Open Settings → [Your Name] → Subscriptions to manage Hmong Date Unlimited."
          : "Use the manage link in your receipt email."
    );
  };

  return (
    <View style={[s.ct, { paddingTop: ins.top }]}>
      <View style={s.header}>
        <TouchableOpacity
          onPress={() => {
            if (router.canGoBack && router.canGoBack()) {
              router.back();
            } else {
              router.replace("/(tabs)/explore" as never);
            }
          }}
          testID="close-sub"
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <X size={26} color="#FFF" />
        </TouchableOpacity>
        <Text style={s.title}>{t("mySubscription")}</Text>
        <View style={{ width: 26 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 160 }}>
        <View style={s.heroWrap}>
          <LinearGradient
            colors={["#3a0512", "#1a0208"] as const}
            style={[s.heroCard, { borderColor: Colors.primary }]}
          >
            <Flame size={36} color={Colors.primary} fill={Colors.primary} />
            <Text style={s.brand}>Hmong Date</Text>
            <Text style={s.planName}>UNLIMITED</Text>
            <View style={s.priceRow}>
              <Text style={s.priceBig} testID="sub-price">{priceLabel}</Text>
            </View>
            <Text style={s.heroSub}>One plan. Everything unlocked.</Text>
          </LinearGradient>
        </View>

        <View style={s.section}>
          <View style={s.sectionPill}>
            <Sparkles size={12} color="#FFF" />
            <Text style={s.sectionPillText}>What you get</Text>
          </View>
          <View style={s.featureCard}>
            {PERKS.map((p) => (
              <View key={p.label} style={s.featureRow}>
                <View style={s.featureIcon}>
                  <Check size={20} color={Colors.primary} strokeWidth={3} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.featureLabel}>{p.label}</Text>
                  {p.desc ? <Text style={s.featureDesc}>{p.desc}</Text> : null}
                </View>
              </View>
            ))}
          </View>
        </View>

        {WEB && !isPaid && (
          <View style={s.webUpgrade} testID="web-upgrade-panel">
            <Text style={s.webTitle}>Upgrade in the Hmong Date app</Text>
            <Text style={s.webBody}>
              Get Unlimited in the Android app, signed in with this same account. Then tap
              "Refresh my plan" below, and Unlimited unlocks here on the website too.
            </Text>
            <Image source={require("@/assets/images/play-qr.png")} style={s.qr} testID="play-qr" />
            <Text style={s.webHint}>Scan with your phone's camera</Text>
            <Text style={s.iosNote} testID="ios-coming-soon">iPhone app coming soon</Text>
          </View>
        )}

        <View style={s.footerActions}>
          <TouchableOpacity
            onPress={restore}
            style={s.restoreBtn}
            disabled={busy === "restore"}
            testID="restore-purchases"
          >
            {busy === "restore" ? (
              <ActivityIndicator color="rgba(255,255,255,0.7)" />
            ) : (
              <Text style={s.restoreTxt}>{WEB ? "Refresh my plan" : "Restore purchases"}</Text>
            )}
          </TouchableOpacity>
          {hasStoreSub && (
            <TouchableOpacity
              onPress={() => void manageInStore()}
              style={s.restoreBtn}
              testID="manage-subscription"
            >
              <Text style={s.restoreTxt}>
                {storeName === "your billing page" ? "Manage subscription" : `Manage subscription in ${storeName.replace("the ", "")}`}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {!WEB && priceReady && <Text style={s.legal}>
          Hmong Date Unlimited auto-renews monthly at {priceLabel} until cancelled. Payment
          is charged to your {STORE} {WEB ? "" : "account "}at
          confirmation of purchase. Your subscription renews within 24 hours before the end of the
          current period unless auto-renewal is turned off at least 24 hours before that. You can{" "}
          {WEB ? "manage or cancel anytime from Manage subscription or your receipt email." : `manage or cancel anytime in your ${STORE} account settings — uninstalling the app does not cancel it.`}
        </Text>}

        <View style={s.legalLinks}>
          <TouchableOpacity onPress={() => Linking.openURL("https://hmongdate.com/terms.html").catch(() => {})}>
            <Text style={s.legalLink}>Terms of Service</Text>
          </TouchableOpacity>
          <Text style={s.legalDivider}>·</Text>
          <TouchableOpacity onPress={() => Linking.openURL("https://hmongdate.com/privacy.html").catch(() => {})}>
            <Text style={s.legalLink}>Privacy Policy</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <View style={[s.ctaWrap, { paddingBottom: Math.max(ins.bottom, 16) }]}>
        {isPaid ? (
          <View style={[s.cta, { backgroundColor: "rgba(255,255,255,0.08)", borderWidth: 1, borderColor: "rgba(255,255,255,0.2)" }]}>
            <Crown size={18} color={Colors.accent} />
            <Text style={[s.ctaText, { color: "#FFF", marginLeft: 8 }]} testID="sub-status">{subEndsAt ? `Unlimited ends ${new Date(subEndsAt).toLocaleDateString()}` : "You're on Unlimited"}</Text>
          </View>
        ) : WEB ? (
          <TouchableOpacity activeOpacity={0.9} onPress={() => Linking.openURL(PLAY_STORE_URL).catch(() => {})} testID="get-on-google-play">
            <LinearGradient colors={["#ff5574", "#ff8a3d"] as const} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.cta}>
              <Text style={s.ctaText}>GET IT ON GOOGLE PLAY</Text>
            </LinearGradient>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity activeOpacity={0.9} onPress={buy} disabled={!!busy} testID="buy-unlimited">
            <LinearGradient
              colors={["#ff5574", "#ff8a3d"] as const}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={s.cta}
            >
              {busy === "buy" ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={s.ctaText}>{!priceReady ? priceLabel : "GO UNLIMITED · " + priceLabel.replace(" / ", "/")}</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  ct: { flex: 1, backgroundColor: "#000" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 14 },
  title: { color: "#FFF", fontSize: 18, fontWeight: "700" as const },
  heroWrap: { paddingHorizontal: 24, paddingTop: 6 },
  heroCard: { borderRadius: 22, borderWidth: 2, padding: 28, alignItems: "center", gap: 8 },
  brand: { color: "rgba(255,255,255,0.55)", fontSize: 12, letterSpacing: 2, fontWeight: "700" as const, marginTop: 6 },
  planName: { color: "#FFF", fontSize: 32, fontWeight: "900" as const, letterSpacing: 1, marginTop: 2 },
  priceRow: { flexDirection: "row", alignItems: "baseline", marginTop: 8 },
  priceBig: { color: "#FFF", fontSize: 28, fontWeight: "800" as const, letterSpacing: -0.5 },
  heroSub: { color: "rgba(255,255,255,0.7)", fontSize: 13, marginTop: 6 },
  section: { paddingHorizontal: 20, marginTop: 28 },
  sectionPill: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.2)", borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6, backgroundColor: "#000", zIndex: 2, marginBottom: -16 },
  sectionPillText: { color: "#FFF", fontSize: 13, fontWeight: "600" as const },
  featureCard: { borderWidth: 1, borderColor: "rgba(255,255,255,0.12)", borderRadius: 16, padding: 16, paddingTop: 22 },
  featureRow: { flexDirection: "row", alignItems: "flex-start", gap: 14, paddingVertical: 10 },
  featureIcon: { width: 24, alignItems: "center", marginTop: 2 },
  featureLabel: { color: "#FFF", fontSize: 15, fontWeight: "700" as const },
  featureDesc: { color: "rgba(255,255,255,0.55)", fontSize: 13, marginTop: 4, lineHeight: 18 },
  restoreBtn: { alignSelf: "center", marginTop: 24, paddingVertical: 8, paddingHorizontal: 14 },
  restoreTxt: { color: "rgba(255,255,255,0.7)", fontSize: 13, fontWeight: "600" as const, textDecorationLine: "underline" },
  footerActions: { flexDirection: "column", alignItems: "center", gap: 6 },
  legalLinks: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 10, marginTop: 12 },
  legalLink: { color: "rgba(255,255,255,0.55)", fontSize: 12, fontWeight: "600" as const, textDecorationLine: "underline" },
  legalDivider: { color: "rgba(255,255,255,0.3)", fontSize: 12 },
  legal: { color: "rgba(255,255,255,0.4)", fontSize: 11, textAlign: "center" as const, marginTop: 18, marginHorizontal: 28, lineHeight: 16 },
  ctaWrap: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, backgroundColor: "#000" },
  cta: { borderRadius: 999, paddingVertical: 18, alignItems: "center", justifyContent: "center", flexDirection: "row", ...Platform.select({ ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 8 }, default: {} }) },
  webUpgrade: { marginHorizontal: 20, marginTop: 28, borderWidth: 1, borderColor: "rgba(255,255,255,0.12)", borderRadius: 16, padding: 20, alignItems: "center" },
  webTitle: { color: "#FFF", fontSize: 17, fontWeight: "800" as const, textAlign: "center" as const },
  webBody: { color: "rgba(255,255,255,0.7)", fontSize: 13, lineHeight: 19, textAlign: "center" as const, marginTop: 8 },
  qr: { width: 150, height: 150, marginTop: 16, borderRadius: 8 },
  webHint: { color: "rgba(255,255,255,0.5)", fontSize: 12, marginTop: 8 },
  iosNote: { color: Colors.accent, fontSize: 13, fontWeight: "700" as const, marginTop: 14 },
  ctaText: { color: "#FFF", fontSize: 15, fontWeight: "800" as const, letterSpacing: 1 },
});
