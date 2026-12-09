import { Platform } from "react-native";
import * as Crypto from "expo-crypto";
import * as WebBrowser from "expo-web-browser";
import { OAuthProvider, signInWithCredential, signInWithPopup, updateProfile, reauthenticateWithPopup, revokeAccessToken, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";

// Apple "Services ID" (web + Android). Must match the identifier created in the Apple Developer portal.
export const APPLE_SERVICES_ID = "com.hmongdate.app.signin";
const ANDROID_RETURN_URL = "https://hmongdate.com/auth/apple/callback";
const APP_RETURN = "rork-app://apple-auth";

type Result = { ok: boolean; error?: string };
type AppleModule = typeof import("expo-apple-authentication");
let mod: AppleModule | null = null;

// Lazy-load so builds without the native module don't crash.
function load(): AppleModule | null {
  if (Platform.OS !== "ios") return null;
  if (mod) return mod;
  try {
    mod = require("expo-apple-authentication") as AppleModule;
    return mod;
  } catch {
    return null;
  }
}

function appleProvider() {
  const p = new OAuthProvider("apple.com");
  p.addScope("email");
  p.addScope("name");
  return p;
}

async function nonces() {
  const raw = Crypto.randomUUID();
  return { raw, hashed: await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, raw) };
}

async function saveName(user: User, name: string) {
  if (name && !user.displayName) await updateProfile(user, { displayName: name }).catch(() => {});
}

export async function appleSignInAvailable(): Promise<boolean> {
  if (Platform.OS !== "ios") return true;
  const a = load();
  if (!a) return false;
  try { return await a.isAvailableAsync(); } catch { return false; }
}

async function iosSignIn(): Promise<Result & { code?: string }> {
  const a = load();
  if (!a) return { ok: false, error: "Please update the app to use Sign in with Apple." };
  try {
    const { raw, hashed } = await nonces();
    const res = await a.signInAsync({ requestedScopes: [a.AppleAuthenticationScope.FULL_NAME, a.AppleAuthenticationScope.EMAIL], nonce: hashed });
    if (!res.identityToken) return { ok: false, error: "Apple didn't return a sign-in token. Please try again." };
    const { user } = await signInWithCredential(auth, new OAuthProvider("apple.com").credential({ idToken: res.identityToken, rawNonce: raw }));
    await saveName(user, [res.fullName?.givenName, res.fullName?.familyName].filter(Boolean).join(" "));
    return { ok: true, code: res.authorizationCode ?? undefined };
  } catch (e: any) {
    if (e?.code === "ERR_REQUEST_CANCELED") return { ok: false, error: "Sign-in canceled" };
    console.log("[apple] ios error", e?.code, e?.message);
    return { ok: false, error: e?.message ?? "Apple sign-in failed." };
  }
}

async function webSignIn(): Promise<Result> {
  try {
    await signInWithPopup(auth, appleProvider());
    return { ok: true };
  } catch (e: any) {
    if (e?.code === "auth/popup-closed-by-user" || e?.code === "auth/cancelled-popup-request") return { ok: false, error: "Sign-in canceled" };
    if (e?.code === "auth/account-exists-with-different-credential") return { ok: false, error: "This email already has an account. Sign in with Google or email instead." };
    return { ok: false, error: e?.code === "auth/popup-blocked" ? "Your browser blocked the sign-in window. Please allow pop-ups and try again." : e?.message ?? "Apple sign-in failed." };
  }
}

async function androidSignIn(): Promise<Result> {
  try {
    const { raw, hashed } = await nonces();
    const state = Crypto.randomUUID();
    const q = new URLSearchParams({
      client_id: APPLE_SERVICES_ID, redirect_uri: ANDROID_RETURN_URL, response_type: "code id_token",
      response_mode: "form_post", scope: "name email", nonce: hashed, state,
    });
    const r = await WebBrowser.openAuthSessionAsync(`https://appleid.apple.com/auth/authorize?${q.toString()}`, APP_RETURN);
    if (r.type !== "success") return { ok: false, error: "Sign-in canceled" };
    const back = new URLSearchParams(r.url.split("?")[1] ?? "");
    if (back.get("error")) return { ok: false, error: back.get("error") === "user_cancelled_authorize" ? "Sign-in canceled" : "Apple sign-in failed. Please try again." };
    const idToken = back.get("id_token");
    if (!idToken || back.get("state") !== state) return { ok: false, error: "Apple sign-in failed. Please try again." };
    const { user } = await signInWithCredential(auth, new OAuthProvider("apple.com").credential({ idToken, rawNonce: raw }));
    let name = "";
    try { const u = JSON.parse(back.get("user") ?? "{}"); name = [u?.name?.firstName, u?.name?.lastName].filter(Boolean).join(" "); } catch {}
    await saveName(user, name);
    return { ok: true };
  } catch (e: any) {
    console.log("[apple] android error", e?.code, e?.message);
    if (e?.code === "auth/account-exists-with-different-credential") return { ok: false, error: "This email already has an account. Sign in with Google or email instead." };
    return { ok: false, error: e?.message ?? "Apple sign-in failed." };
  }
}

export async function appleSignIn(): Promise<Result> {
  if (Platform.OS === "ios") return iosSignIn();
  if (Platform.OS === "web") return webSignIn();
  return androidSignIn();
}

/** Apple requires apps to revoke the Apple login when an account is deleted. Best effort. */
export async function revokeAppleIfLinked(): Promise<void> {
  const u = auth.currentUser;
  if (!u?.providerData.some((p) => p.providerId === "apple.com")) return;
  try {
    if (Platform.OS === "ios") {
      const r = await iosSignIn();
      if (r.code) await revokeAccessToken(auth, r.code);
    } else if (Platform.OS === "web") {
      const res = await reauthenticateWithPopup(u, appleProvider());
      const token = OAuthProvider.credentialFromResult(res)?.accessToken;
      if (token) await revokeAccessToken(auth, token);
    }
  } catch (e: any) {
    console.log("[apple] revoke skipped", e?.code, e?.message);
  }
}
