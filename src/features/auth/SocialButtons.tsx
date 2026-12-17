import * as AppleAuthentication from "expo-apple-authentication";
import { GoogleSignin, isCancelledResponse } from "@react-native-google-signin/google-signin";
import { router } from "expo-router";
import { memo, useCallback, useState } from "react";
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
import { useSocialLoginMutation } from "@/features/auth/useAuthMutations";
import { useThemeColors } from "@/features/settings/theme";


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

  // Hide Google where it cannot work yet (iOS needs its own client ID) so users never see a broken button.
  const showGoogle =
    env.googleSignIn &&
    env.googleServerClientId.length > 0 &&
    (Platform.OS !== "ios" || env.googleIosClientId.length > 0);
  const showApple = Platform.OS === "ios" && env.appleSignIn;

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
          onError: (err) => {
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
          onSettled: () => {
            setBusyProvider(null);
          },
        },
      );
    },
    [onError, socialMutation],
  );

  const handleGooglePress = useCallback(async () => {
    if (disabled || busyProvider !== null) return;
    if (env.googleServerClientId.length === 0) {
      onError(new AuthError("validation", t("errGoogleNotConfigured")));
      return;
    }
    // iOS needs its own client ID; without it the native module raises a fatal red screen.
    if (Platform.OS === "ios" && env.googleIosClientId.length === 0) {
      onError(new AuthError("validation", t("errGoogleNotConfigured")));
      return;
    }
    setBusyProvider("google");
    try {
      // Native picker lists the accounts already on the phone; sign out first so it always asks which one.
      GoogleSignin.configure({
        webClientId: env.googleServerClientId,
        ...(Platform.OS === "ios" ? { iosClientId: env.googleIosClientId } : {}),
      });
      await GoogleSignin.signOut().catch(() => undefined);
      const response = await GoogleSignin.signIn();
      if (isCancelledResponse(response)) {
        setBusyProvider(null);
        return;
      }
      const idToken = response.data.idToken;
      if (!idToken) {
        setBusyProvider(null);
        onError(new AuthError("validation", t("errSocialSignInFailed")));
        return;
      }
      submitProviderToken("google", { identityToken: idToken });
    } catch (err) {
      setBusyProvider(null);
      if (__DEV__) console.warn("Google sign-in failed", err);
      onError(new AuthError("validation", t("errSocialSignInFailed")));
    }
  }, [busyProvider, disabled, onError, submitProviderToken, t]);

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
        setBusyProvider(null);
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
        setBusyProvider(null);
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
      setBusyProvider(null);
      const code =
        err && typeof err === "object" && "code" in err
          ? (err as { code?: string }).code
          : undefined;
      if (code === "ERR_REQUEST_CANCELED") {
        return;
      }
      onError(err);
    }
  }, [busyProvider, disabled, onError, submitProviderToken, t]);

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
    </View>
  );
});
