import * as AppleAuthentication from "expo-apple-authentication";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { memo, useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Platform, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { env } from "@/core/config/env";
import { cn } from "@/core/utils/cn";
import { authApi } from "@/data/api/authApi";
import {
  AuthError,
  SocialRegistrationRequiredError,
  TwoFactorRequiredError,
} from "@/data/models/auth";
import { socialProviders } from "@/features/auth/socialProviders";
import { useSocialLoginMutation } from "@/features/auth/useAuthMutations";
import { useThemeColors } from "@/features/settings/theme";
import { useOAuthStore } from "@/state/oauthStore";


const GOOGLE_REDIRECT = "sazai://oauth/callback";

/** One-time code the server appends to the app redirect, or null on cancel/failure. */
export function googleCodeFrom(url: string): string | null {
  const query = url.split("?")[1]?.split("#")[0] ?? "";
  const code = new URLSearchParams(query).get("code");
  return code && /^[A-Za-z0-9]{20,128}$/.test(code) ? code : null;
}

const GoogleLogo = memo(function GoogleLogo() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48">
      <Path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <Path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <Path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <Path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </Svg>
  );
});

const AppleLogo = memo(function AppleLogo({ color }: { color: string }) {
  return (
    <Text style={{ fontSize: 20, lineHeight: 22, color }}>
      {"\uF8FF"}
    </Text>
  );
});

interface SocialButtonsProps {
  disabled?: boolean;
  onError: (error: unknown) => void;
}

export const SocialButtons = memo(function SocialButtons({
  disabled = false,
  onError,
}: SocialButtonsProps) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const [busyProvider, setBusyProvider] = useState<"google" | "apple" | null>(
    null,
  );
  const socialMutation = useSocialLoginMutation();

  // The button keeps its spinner from the tap until the app has moved on, so there is no idle moment on this screen.
  const oauthPending = useOAuthStore((st) => st.pending);
  useEffect(() => {
    if (!oauthPending) setBusyProvider((current) => (current === "google" ? null : current));
  }, [oauthPending]);

  const finish = useCallback(() => {
    setBusyProvider(null);
    useOAuthStore.getState().setPending(false);
  }, []);


  // Apple sign-in exists only on iOS 13+; ask the device once so an unsupported one never sees the button.
  const [appleAvailable, setAppleAvailable] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "ios" || !env.appleSignIn) return;
    let alive = true;
    AppleAuthentication.isAvailableAsync()
      .then((ok) => alive && setAppleAvailable(ok))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const providers = socialProviders(Platform.OS, { google: env.googleSignIn, apple: env.appleSignIn }, appleAvailable);
  const showGoogle = providers.includes("google");
  const showApple = providers.includes("apple");

  const submitProviderToken = useCallback(
    (
      provider: "google" | "apple",
      credential: { identityToken?: string; code?: string },
      nonce?: string,
      appleName?: string,
    ) => {
      socialMutation.mutate(
        { provider, ...credential, nonce, appleName },
        {
          // Stays busy: the root guard clears the pending flag once the app has moved on to the next screen.
          onError: (err) => {
            finish();
            if (err instanceof TwoFactorRequiredError) {
              router.push("/(auth)/two-factor");
              return;
            }
            if (err instanceof SocialRegistrationRequiredError) {
              router.push("/(auth)/social-onboarding");
              return;
            }
            onError(err);
          },
        },
      );
    },
    [finish, onError, socialMutation],
  );

  const handleGooglePress = useCallback(async () => {
    if (disabled || busyProvider !== null) return;
    setBusyProvider("google");
    useOAuthStore.getState().setPending(true);
    try {
      // Server-mediated flow: same on iOS and Android, no per-platform Google client IDs or SHA-1 needed.
      const url = `${env.apiBaseUrl}/auth/google/mobile?redirect_uri=${encodeURIComponent(GOOGLE_REDIRECT)}`;
      const result = await WebBrowser.openAuthSessionAsync(url, GOOGLE_REDIRECT);
      if (result.type === "success") useOAuthStore.getState().setReturning();
      if (result.type !== "success") {
        finish();
        return;
      }
      const code = googleCodeFrom(result.url);
      if (!code) {
        finish();
        if (!result.url.includes("error=cancelled")) {
          onError(new AuthError("validation", t("errSocialSignInFailed")));
        }
        return;
      }
      submitProviderToken("google", { code });
    } catch (err) {
      finish();
      if (__DEV__) console.warn("Google sign-in failed", err);
      onError(new AuthError("validation", t("errSocialSignInFailed")));
    }
  }, [busyProvider, disabled, finish, onError, submitProviderToken, t]);

  const handleApplePress = useCallback(async () => {
    if (disabled || busyProvider !== null) return;
    if (Platform.OS !== "ios") {
      onError(new AuthError("validation", t("errAppleUnavailable")));
      return;
    }
    setBusyProvider("apple");
    try {
      const available = await AppleAuthentication.isAvailableAsync();
      if (!available) {
        finish();
        onError(new AuthError("validation", t("errAppleUnavailable")));
        return;
      }
      const nonce = await authApi.requestAppleNonce();
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce,
      });
      if (!credential.identityToken) {
        finish();
        onError(new AuthError("validation"));
        return;
      }
      const fullName = [
        credential.fullName?.givenName,
        credential.fullName?.familyName,
      ]
        .filter((part): part is string => Boolean(part && part.trim()))
        .join(" ")
        .trim();

      submitProviderToken(
        "apple",
        { identityToken: credential.identityToken },
        nonce,
        fullName || undefined,
      );
    } catch (err: unknown) {
      finish();
      const code =
        err && typeof err === "object" && "code" in err
          ? (err as { code?: string }).code
          : undefined;
      if (code === "ERR_REQUEST_CANCELED") {
        return;
      }
      onError(err);
    }
  }, [busyProvider, disabled, finish, onError, submitProviderToken, t]);

  if (!showGoogle && !showApple) {
    return null;
  }

  const isBusy = disabled || busyProvider !== null || socialMutation.isPending;

  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3 py-1">
        <View className="h-px flex-1 bg-border" />
        <Text className="font-sans text-[12.5px] text-muted">
          {t("orContinueWith")}
        </Text>
        <View className="h-px flex-1 bg-border" />
      </View>

      {showApple ? (
        <AnimatedPressable
          onPress={() => void handleApplePress()}
          disabled={isBusy}
          accessibilityRole="button"
          accessibilityLabel={t("continueWithApple")}
          className={cn(
            "h-12 flex-row items-center justify-between rounded-full bg-ink px-4",
            isBusy && busyProvider !== "apple" && "opacity-50",
          )}
        >
          <View className="w-6 items-center">
            <AppleLogo color={colors.page} />
          </View>
          {busyProvider === "apple" ? (
            <ActivityIndicator size="small" color={colors.page} />
          ) : (
            <Text
              style={{ color: colors.page }}
              className="font-sans-semibold text-[14.5px]"
            >
              {t("continueWithApple")}
            </Text>
          )}
          <View className="w-6" />
        </AnimatedPressable>
      ) : null}

      {showGoogle ? (
        <AnimatedPressable
          onPress={() => void handleGooglePress()}
          disabled={isBusy}
          accessibilityRole="button"
          accessibilityLabel={t("continueWithGoogle")}
          className={cn(
            "h-12 flex-row items-center justify-between rounded-full border border-border bg-surface px-4",
            isBusy && busyProvider !== "google" && "opacity-50",
          )}
        >
          <View className="w-6 items-center">
            <GoogleLogo />
          </View>
          {busyProvider === "google" ? (
            <ActivityIndicator size="small" color="#6A54D8" />
          ) : (
            <Text className="font-sans-semibold text-[14.5px] text-ink">
              {t("continueWithGoogle")}
            </Text>
          )}
          <View className="w-6" />
        </AnimatedPressable>
      ) : null}
    </View>
  );
});
