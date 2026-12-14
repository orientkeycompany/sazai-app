import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, View } from "react-native";

import { AppSheet } from "@/components/ui/AppSheet";
import { LabeledField } from "@/components/ui/LabeledField";
import { SazButton } from "@/components/ui/SazButton";
import { formatApiError } from "@/data/api/httpClient";
import { oauthSucceeded, storesApi } from "@/data/api/storesApi";
import { OAUTH_PLATFORMS, STORE_FIELDS, type OAuthPlatform, type Store, type StorePlatform } from "@/data/models/commerce";
import { useInvalidate, useWorkspaceMutation } from "@/data/query/workspaceQuery";
import { ToggleRow } from "@/features/settings/ui";
import { showToast } from "@/state/toastStore";

/** Brand names stay as-is in every language; generic platforms are translated. */
const BRAND: Partial<Record<string, string>> = { shopify: "Shopify", woocommerce: "WooCommerce", odoo: "Odoo", erpnext: "ERPNext" };
const PLATFORM_KEY: Record<string, string> = { website: "stoWebsite", custom: "stoCustom", bridge: "stoBridge" };

export function platformLabel(platform: string, t: (key: string) => string): string {
  return BRAND[platform] ?? (PLATFORM_KEY[platform] ? t(PLATFORM_KEY[platform]) : platform);
}

const FIELD_KEY: Record<string, string> = {
  access_token: "stoFieldAccessToken",
  consumer_key: "stoFieldConsumerKey",
  consumer_secret: "stoFieldConsumerSecret",
  database: "stoFieldDatabase",
  login: "stoFieldLogin",
  api_key: "stoFieldApiKey",
  api_secret: "stoFieldApiSecret",
  products_endpoint: "stoFieldProductsEndpoint",
  orders_endpoint: "stoFieldOrdersEndpoint",
  health_check_url: "stoFieldHealthUrl",
};
const SECRET = new Set(["access_token", "consumer_secret", "api_key", "api_secret"]);
const isOAuth = (p: string): p is OAuthPlatform => (OAUTH_PLATFORMS as readonly string[]).includes(p);
const isPlatform = (p: string): p is StorePlatform => p in STORE_FIELDS;

interface Props {
  /** Platform of a new connection; ignored when `store` is set. */
  platform: StorePlatform | null;
  store: Store | null;
  visible: boolean;
  onClose: () => void;
  onDelete: (store: Store) => void;
}

/** Connect a store (credentials or OAuth) or edit one: name, order push, new keys, test and sync. */
export function StoreEditorSheet({ platform, store, visible, onClose, onDelete }: Props) {
  const { t } = useTranslation();
  const refresh = useInvalidate();
  const kind = store?.platform ?? platform ?? "";
  const fields = isPlatform(kind) ? STORE_FIELDS[kind] : [];
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [push, setPush] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [urlError, setUrlError] = useState<string | undefined>();
  const [oauthBusy, setOauthBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setUrl("");
    setName(store?.name ?? "");
    setPush(store?.push_orders ?? false);
    setAllowed(false);
    setCredentials({});
    setUrlError(undefined);
  }, [visible, store]);

  const invalidate = ["stores", "products", "products-summary"];
  const save = useWorkspaceMutation({
    mutationFn: () =>
      store
        ? storesApi.update(store.id, { name, pushOrders: store.can_push_orders ? push : undefined, credentials })
        : storesApi.connect({ platform: kind as StorePlatform, storeUrl: url, name, pushOrders: push, permissionConfirmed: allowed, credentials }),
    invalidate,
    success: store ? t("saved") : t("stoConnected"),
    onSuccess: onClose,
  });
  const test = useWorkspaceMutation({ mutationFn: (id: number) => storesApi.test(id), success: t("stoTestOk") });
  const sync = useWorkspaceMutation({ mutationFn: (id: number) => storesApi.sync(id), invalidate, success: t("stoSyncQueued") });
  const busy = save.isPending || oauthBusy;

  const needsUrl = () => {
    if (url.trim()) return true;
    setUrlError(t("errRequired"));
    return false;
  };

  const submit = () => {
    if (!store && !needsUrl()) return;
    save.mutate();
  };

  const connectOAuth = async () => {
    if (!isOAuth(kind) || !needsUrl()) return;
    setOauthBusy(true);
    try {
      const authUrl = await storesApi.oauthUrl(kind, url);
      const result = await WebBrowser.openAuthSessionAsync(authUrl, "sazai://oauth/callback");
      if (result.type === "success") {
        if (oauthSucceeded(result.url, kind)) {
          showToast(t("stoConnected"), { tone: "success" });
          onClose();
        } else {
          showToast(t("stoOAuthFailed"), { tone: "error" });
        }
      }
    } catch (error) {
      showToast(formatApiError(error, t), { tone: "error" });
    } finally {
      // The store may have been saved server-side even when the browser was dismissed.
      refresh(...invalidate);
      setOauthBusy(false);
    }
  };

  const title = store ? store.name || platformLabel(kind, t) : t("stoConnectTo", { platform: platformLabel(kind, t) });

  return (
    <AppSheet
      padded
      visible={visible}
      title={title}
      subtitle={store?.domain ?? undefined}
      onClose={busy ? () => undefined : onClose}
      onDelete={store ? () => onDelete(store) : undefined}
      deleteLabel={t("stoDisconnect")}
      deleteDisabled={busy}
      footer={
        <SazButton
          label={store ? t("save") : isOAuth(kind) ? t("stoConnectManual") : t("stoConnect")}
          variant={!store && isOAuth(kind) ? "outline" : "primary"}
          loading={save.isPending}
          disabled={busy || (kind === "website" && !store && !allowed)}
          onPress={submit}
        />
      }
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-3.5 pb-4">
        {!store ? (
          <LabeledField
            label={kind === "shopify" ? t("stoShopDomain") : t("stoStoreUrl")}
            required
            showRequiredMark
            placeholder={kind === "shopify" ? "your-shop.myshopify.com" : "https://"}
            value={url}
            onChangeText={(v) => {
              setUrl(v);
              setUrlError(undefined);
            }}
            error={urlError}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            ltr
          />
        ) : null}

        {!store && isOAuth(kind) ? (
          <View className="gap-2">
            <SazButton
              label={t("stoConnectWith", { platform: platformLabel(kind, t) })}
              loading={oauthBusy}
              disabled={busy}
              onPress={() => void connectOAuth()}
            />
            <Text className="font-sans text-[12.5px] leading-[18px] text-muted">{t("stoOAuthHint")}</Text>
          </View>
        ) : null}

        <LabeledField label={t("stoName")} placeholder={t("stoNameHint")} value={name} onChangeText={setName} />

        {fields.map((field) => (
          <LabeledField
            key={field}
            label={t(FIELD_KEY[field] ?? field)}
            placeholder={store ? t("stoKeepCurrent") : undefined}
            value={credentials[field] ?? ""}
            onChangeText={(v) => setCredentials((prev) => ({ ...prev, [field]: v }))}
            secureTextEntry={SECRET.has(field)}
            autoCapitalize="none"
            autoCorrect={false}
            ltr
          />
        ))}

        {kind === "website" && !store ? (
          <ToggleRow title={t("stoWebsitePermission")} subtitle={t("stoWebsitePermissionSub")} value={allowed} onChange={setAllowed} />
        ) : null}
        {(store ? store.can_push_orders : kind !== "website") ? (
          <ToggleRow title={t("stoPushOrders")} subtitle={t("stoPushOrdersSub")} value={push} onChange={setPush} />
        ) : null}

        {store ? (
          <View className="gap-2.5 pt-1">
            <SazButton variant="outline" label={t("stoTest")} loading={test.isPending} disabled={busy} onPress={() => test.mutate(store.id)} />
            <SazButton
              variant="outline"
              label={store.is_syncing ? t("stoSyncing") : t("stoSyncNow")}
              loading={sync.isPending}
              disabled={busy || store.is_syncing}
              onPress={() => sync.mutate(store.id)}
            />
          </View>
        ) : null}
      </ScrollView>
    </AppSheet>
  );
}
