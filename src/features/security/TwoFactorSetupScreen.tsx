import { useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import {
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  MessageSquareText,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Smartphone,
} from "lucide-react-native";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Text, View } from "react-native";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { AppSheet } from "@/components/ui/AppSheet";
import { AuthCodeInput } from "@/components/ui/AuthCodeInput";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { PasswordField } from "@/components/ui/PasswordField";
import { QrCode } from "@/components/ui/QrCode";
import { SazButton } from "@/components/ui/SazButton";
import { SkeletonWorkspaceList } from "@/components/ui/Skeleton";
import { useBlockBackNavigation } from "@/core/navigation/useBlockBackNavigation";
import { confirmNative } from "@/core/ui/confirm";
import { rtlFlipStyle } from "@/core/ui/rtlScroll";
import { cn } from "@/core/utils/cn";
import type { AuthenticatorAction } from "@/data/api/authApi";
import { formatApiError } from "@/data/api/httpClient";
import { settingsApi } from "@/data/api/settingsApi";
import { useChangeAuthenticatorMutation } from "@/features/auth/useAuthMutations";
import { PhoneFactorSheet, type PhoneMode } from "@/features/security/PhoneFactorSheet";
import { RecoveryCodes } from "@/features/security/RecoveryCodes";
import { settingsKey, useSettingsQuery } from "@/features/settings/hooks";
import { useThemeColors } from "@/features/settings/theme";
import { ListRow, Pill, QueryBoundary, RowGroup, SectionLabel, SettingsPage, useIsRtl } from "@/features/settings/ui";
import { useSessionStore } from "@/state/sessionStore";
import { showToast } from "@/state/toastStore";

const SIX_DIGITS = /^\d{6}$/;

/** Splits a base32 secret into groups of four for typing by hand. */
const groupSecret = (secret: string) => secret.replace(/\s+/g, "").replace(/(.{4})/g, "$1 ").trim();

function StepBar({ step, total }: { step: number; total: number }) {
  const { t } = useTranslation();
  const label = t("tfaStepOf", { step: step + 1, total });
  return (
    <View className="gap-2" accessible accessibilityLabel={label}>
      <View className="flex-row gap-1.5">
        {Array.from({ length: total }).map((_, i) => (
          <View key={i} className={cn("h-1.5 flex-1 rounded-full", i <= step ? "bg-brand" : "bg-field")} />
        ))}
      </View>
      <Text className="font-sans-medium text-[12.5px] text-muted">{label}</Text>
    </View>
  );
}

function useInvalidateSecurity() {
  const queryClient = useQueryClient();
  const workspaceId = useSessionStore((s) => s.user?.workspace_id);
  return useCallback(
    () => void queryClient.invalidateQueries({ queryKey: settingsKey(workspaceId, "security") }),
    [queryClient, workspaceId],
  );
}

/* ---------------- Authenticator setup: password, scan, verify, save codes ---------------- */

function AuthenticatorSetupSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const isRtl = useIsRtl();
  const mutation = useChangeAuthenticatorMutation();
  const refresh = useInvalidateSecurity();
  const [step, setStep] = useState(0);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [secret, setSecret] = useState<string | null>(null);
  const [otpauth, setOtpauth] = useState<string | null>(null);
  const [codes, setCodes] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const busy = mutation.isPending;
  useBlockBackNavigation(busy || step === 3);

  const close = () => {
    setStep(0);
    setPassword("");
    setCode("");
    setSecret(null);
    setOtpauth(null);
    setCodes([]);
    setSaved(false);
    setError(undefined);
    onClose();
  };

  const start = () => {
    if (!password) {
      setError(t("errPasswordRequired"));
      return;
    }
    setError(undefined);
    mutation.mutate(
      { action: "start", password },
      {
        onSuccess: (res) => {
          setSecret(res.secret ?? null);
          setOtpauth(res.otpauth_url ?? null);
          setStep(1);
        },
        onError: (err) => setError(formatApiError(err, t)),
      },
    );
  };

  const confirm = (value = code) => {
    if (!SIX_DIGITS.test(value)) {
      setError(t("errTwoFactorCodeInvalid"));
      return;
    }
    setError(undefined);
    mutation.mutate(
      { action: "confirm", password, code: value },
      {
        onSuccess: (res) => {
          setCodes(res.recovery_codes);
          setPassword("");
          setStep(3);
          refresh();
          showToast(t("twoFactorEnabledNotice"), { tone: "success" });
        },
        onError: (err) => {
          setCode("");
          setError(formatApiError(err, t));
        },
      },
    );
  };

  const footer =
    step === 0 ? (
      <SazButton label={t("twoFactorStart")} loading={busy} onPress={start} />
    ) : step === 1 ? (
      <SazButton label={t("tfaNext")} onPress={() => setStep(2)} />
    ) : step === 2 ? (
      <SazButton label={t("twoFactorConfirm")} loading={busy} onPress={() => confirm()} />
    ) : (
      <SazButton label={t("tfaDone")} disabled={!saved} onPress={close} />
    );

  return (
    <AppSheet
      padded
      visible={visible}
      title={t("tfaAppSetupTitle")}
      onClose={busy || step === 3 ? () => undefined : close}
      footer={footer}
    >
      <View className="gap-5 pb-4">
        <StepBar step={step} total={4} />

        {step === 0 ? (
          <>
            <Text className="font-sans text-[14px] leading-[21px] text-text2">{t("tfaPasswordStep")}</Text>
            <PasswordField
              label={t("password")}
              placeholder={t("twoFactorPasswordFor")}
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                setError(undefined);
              }}
              error={error}
            />
          </>
        ) : null}

        {step === 1 ? (
          <>
            <Text className="font-sans text-[14px] leading-[21px] text-text2">{t("tfaScanStep")}</Text>
            {otpauth ? (
              <View className="items-center">
                <View className="rounded-[20px] border border-border bg-white p-3">
                  <QrCode value={otpauth} label={t("tfaQrLabel")} />
                </View>
              </View>
            ) : null}
            {otpauth ? (
              <SazButton
                variant="outline"
                label={t("tfaOpenApp")}
                icon={
                  <View style={rtlFlipStyle(isRtl)}>
                    <ExternalLink size={16} strokeWidth={1.9} color={colors.brand} />
                  </View>
                }
                onPress={() => {
                  void Linking.openURL(otpauth).catch(() => showToast(t("tfaNoApp"), { tone: "info" }));
                }}
              />
            ) : null}
            {secret ? (
              <View className="gap-2">
                <Text className="font-sans-medium text-[13.5px] text-text2">{t("tfaManualKey")}</Text>
                <AnimatedPressable
                  onPress={() => {
                    void Clipboard.setStringAsync(secret).then(() => showToast(t("tfaCopied"), { tone: "success" }));
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={t("tfaCopyKey")}
                  className="flex-row items-center gap-3 rounded-field border border-border bg-field px-4 py-3"
                >
                  <Text
                    selectable
                    style={{ writingDirection: "ltr" }}
                    className="flex-1 font-num-semibold text-[15px] tracking-wider text-ink"
                  >
                    {groupSecret(secret)}
                  </Text>
                  <Copy size={17} strokeWidth={1.9} color={colors.brand} />
                </AnimatedPressable>
              </View>
            ) : null}
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Text className="font-sans text-[14px] leading-[21px] text-text2">{t("authenticatorChallengeHint")}</Text>
            <AuthCodeInput
              value={code}
              length={6}
              onChange={(v) => {
                setCode(v);
                setError(undefined);
              }}
              onComplete={confirm}
              error={error}
            />
            <SazButton variant="ghost" label={t("tfaBackToQr")} disabled={busy} onPress={() => setStep(1)} />
          </>
        ) : null}

        {step === 3 ? (
          <>
            <View className="flex-row items-start gap-3 rounded-field bg-success-bg p-3.5">
              <ShieldCheck size={20} strokeWidth={1.9} color={colors.success} />
              <Text className="flex-1 font-sans text-[13.5px] leading-[20px] text-success">{t("tfaCodesWarning")}</Text>
            </View>
            <RecoveryCodes codes={codes} />
            <AnimatedPressable
              onPress={() => setSaved((v) => !v)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: saved }}
              className="min-h-[48px] flex-row items-center gap-3"
            >
              <View
                className={cn(
                  "h-6 w-6 items-center justify-center rounded-md border-2",
                  saved ? "border-brand bg-brand" : "border-border bg-surface",
                )}
              >
                {saved ? <Check size={15} strokeWidth={3} color="#FFFFFF" /> : null}
              </View>
              <Text className="flex-1 font-sans-medium text-[14px] text-ink">{t("tfaSavedCheck")}</Text>
            </AnimatedPressable>
          </>
        ) : null}
      </View>
    </AppSheet>
  );
}

/* ---------------- Password-gated actions: show / regenerate codes, disable ---------------- */

type ManageAction = Extract<AuthenticatorAction, "show" | "recovery" | "disable">;

function ManageSheet({ action, onClose }: { action: ManageAction | null; onClose: () => void }) {
  const { t } = useTranslation();
  const mutation = useChangeAuthenticatorMutation();
  const refresh = useInvalidateSecurity();
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [errors, setErrors] = useState<{ password?: string; code?: string }>({});
  useBlockBackNavigation(mutation.isPending);

  const close = () => {
    setPassword("");
    setCode("");
    setCodes(null);
    setErrors({});
    onClose();
  };

  const submit = async () => {
    if (!action) return;
    const next: typeof errors = {};
    if (!password) next.password = t("errPasswordRequired");
    if (action === "disable" && !SIX_DIGITS.test(code)) next.code = t("errTwoFactorCodeInvalid");
    setErrors(next);
    if (next.password || next.code) return;
    if (action === "disable") {
      const ok = await confirmNative({
        title: t("twoFactorDisableTitle"),
        message: t("tfaDisableConfirm"),
        confirmLabel: t("twoFactorDisableAction"),
        destructive: true,
      });
      if (!ok) return;
    }
    mutation.mutate(
      { action, password, code: action === "disable" ? code : undefined },
      {
        onSuccess: (res) => {
          refresh();
          if (action === "disable") {
            showToast(t("twoFactorDisabledNotice"), { tone: "success" });
            close();
            return;
          }
          setCodes(res.recovery_codes);
          showToast(action === "recovery" ? t("twoFactorCodesRegenerated") : t("twoFactorCodesShown"), {
            tone: "success",
          });
        },
        onError: (err) => showToast(formatApiError(err, t), { tone: "error" }),
      },
    );
  };

  const title =
    action === "disable"
      ? t("twoFactorDisableTitle")
      : action === "recovery"
        ? t("twoFactorRegenerate")
        : t("twoFactorShowCodes");

  return (
    <AppSheet
      padded
      size="compact"
      visible={action !== null}
      title={codes ? t("twoFactorRecoveryCodesTitle") : title}
      onClose={mutation.isPending ? () => undefined : close}
      footer={
        codes ? (
          <SazButton label={t("tfaDone")} onPress={close} />
        ) : (
          <SazButton
            label={action === "disable" ? t("twoFactorDisableAction") : t("tfaContinue")}
            loading={mutation.isPending}
            className={action === "disable" ? "bg-danger" : undefined}
            onPress={() => void submit()}
          />
        )
      }
    >
      <View className="gap-4 pb-4">
        {codes ? (
          <>
            <Text className="font-sans text-[13.5px] leading-[20px] text-muted">{t("twoFactorRecoveryCodesHint")}</Text>
            <RecoveryCodes codes={codes} />
          </>
        ) : (
          <>
            <Text className="font-sans text-[14px] leading-[21px] text-text2">
              {action === "disable" ? t("twoFactorDisableHint") : t("tfaPasswordStep")}
            </Text>
            <PasswordField
              label={t("password")}
              placeholder={t("twoFactorPasswordFor")}
              value={password}
              onChangeText={setPassword}
              error={errors.password}
            />
            {action === "disable" ? <AuthCodeInput value={code} length={6} onChange={setCode} error={errors.code} /> : null}
          </>
        )}
      </View>
    </AppSheet>
  );
}

/* ---------------- Hub ---------------- */

export function TwoFactorSetupScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const isRtl = useIsRtl();
  const query = useSettingsQuery("security", settingsApi.securityOverview);
  const [setupOpen, setSetupOpen] = useState(false);
  const [manage, setManage] = useState<ManageAction | null>(null);
  const [phoneMode, setPhoneMode] = useState<PhoneMode>(null);

  const regenerate = async () => {
    const ok = await confirmNative({
      title: t("twoFactorRegenerate"),
      message: t("tfaRegenerateConfirm"),
      confirmLabel: t("twoFactorRegenerate"),
    });
    if (ok) setManage("recovery");
  };

  return (
    <SettingsPage title={t("twoFactor")}>
      <QueryBoundary query={query} skeleton={<SkeletonWorkspaceList rows={4} />}>
        {(data) => {
          const method = data.two_factor_method ?? null;
          const appOn = method === "totp";
          const phoneOn = method === "phone";
          const on = appOn || phoneOn;
          const channels = data.phone_factor?.channels ?? [];
          return (
            <>
              <GlassSurface variant="card" className="items-center gap-3 p-6">
                <View className={cn("h-16 w-16 items-center justify-center rounded-full", on ? "bg-success-bg" : "bg-warning-bg")}>
                  {on ? (
                    <ShieldCheck size={30} strokeWidth={1.75} color={colors.success} />
                  ) : (
                    <ShieldAlert size={30} strokeWidth={1.75} color={colors.warning} />
                  )}
                </View>
                <Text accessibilityRole="header" className="text-center font-sans-bold text-[19px] text-ink">
                  {on ? t("tfaHeroOn") : t("tfaHeroOff")}
                </Text>
                <Text className="text-center font-sans text-[14px] leading-[21px] text-muted">
                  {on ? (appOn ? t("tfaHeroOnApp") : t("tfaHeroOnPhone")) : t("tfaHeroOffBody")}
                </Text>
              </GlassSurface>

              {!data.can_manage_two_factor ? (
                <Text className="px-1 font-sans text-[13.5px] text-muted">{t("tfaManagedElsewhere")}</Text>
              ) : (
                <>
                  <SectionLabel text={t("tfaMethods")} />
                  <RowGroup>
                    <ListRow
                      icon={<Smartphone size={20} strokeWidth={1.75} color={colors.brand} />}
                      title={t("tfaAppTitle")}
                      subtitle={phoneOn ? t("tfaAppBlocked") : t("tfaAppSub")}
                      trailing={<Pill label={appOn ? t("profileStatusOn") : t("twoFactorOff")} tone={appOn ? "success" : "neutral"} />}
                      chevron={!on}
                      onPress={!on ? () => setSetupOpen(true) : undefined}
                    />
                    {channels.length > 0 ? (
                      <ListRow
                        icon={<MessageSquareText size={20} strokeWidth={1.75} color={colors.brand} />}
                        title={t("secPhoneTitle")}
                        subtitle={appOn ? t("secPhoneBlocked") : (data.phone_factor?.masked_phone ?? t("secPhoneSub"))}
                        trailing={
                          <Pill label={phoneOn ? t("profileStatusOn") : t("twoFactorOff")} tone={phoneOn ? "success" : "neutral"} />
                        }
                        chevron={!appOn}
                        onPress={appOn ? undefined : () => setPhoneMode(phoneOn ? "off" : "on")}
                      />
                    ) : null}
                  </RowGroup>

                  {appOn ? (
                    <>
                      <SectionLabel text={t("tfaRecoverySection")} />
                      <RowGroup>
                        <ListRow
                          icon={<KeyRound size={20} strokeWidth={1.75} color={colors.text2} />}
                          title={t("twoFactorShowCodes")}
                          subtitle={t("tfaShowCodesSub")}
                          chevron
                          onPress={() => setManage("show")}
                        />
                        <ListRow
                          icon={<RefreshCw size={20} strokeWidth={1.75} color={colors.text2} />}
                          title={t("twoFactorRegenerate")}
                          subtitle={t("tfaRegenerateSub")}
                          chevron
                          onPress={() => void regenerate()}
                        />
                      </RowGroup>
                      <RowGroup>
                        <ListRow
                          danger
                          icon={<ShieldOff size={20} strokeWidth={1.75} color={colors.danger} />}
                          title={t("twoFactorDisableTitle")}
                          subtitle={t("tfaDisableSub")}
                          onPress={() => setManage("disable")}
                        />
                      </RowGroup>
                    </>
                  ) : null}
                </>
              )}

              <AuthenticatorSetupSheet visible={setupOpen} onClose={() => setSetupOpen(false)} />
              <ManageSheet action={manage} onClose={() => setManage(null)} />
              <PhoneFactorSheet mode={phoneMode} channels={channels} onClose={() => setPhoneMode(null)} />
            </>
          );
        }}
      </QueryBoundary>
    </SettingsPage>
  );
}
