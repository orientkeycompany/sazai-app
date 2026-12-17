import { router } from "expo-router";
import { Bot, Check, ShoppingBag } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Text, useWindowDimensions, View } from "react-native";
import Animated, {
  Extrapolation,
  FadeInDown,
  FadeInUp,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { AnimatedPressable } from "@/components/ui/AnimatedPressable";
import { LanguageButton } from "@/components/ui/LanguagePicker";
import { SazButton } from "@/components/ui/SazButton";
import { getHorizontalRtlConfig } from "@/core/ui/rtlScroll";
import { useIsRtl } from "@/features/settings/ui";
import { useOnboardingStore } from "@/state/onboardingStore";

interface Page {
  title: string;
  body: string;
  kind: "inbox" | "ai" | "order";
}

const PAGES: Page[] = [
  { title: "onb1Title", body: "onb1Body", kind: "inbox" },
  { title: "onb2Title", body: "onb2Body", kind: "ai" },
  { title: "onb3Title", body: "onb3Body", kind: "order" },
];

/** Sample conversations: names are placeholders, channel colors match each app's brand. */
const MOCK_CHATS = [
  { name: "Sara", initial: "S", channel: "#25D366", time: "9:41", msg: "obMsg1", unread: 2 },
  { name: "Ahmed", initial: "A", channel: "#E1306C", time: "9:12", msg: "obMsg2", unread: 1 },
  { name: "Lina", initial: "L", channel: "#0084FF", time: "8:57", msg: "obMsg3", unread: 0 },
  { name: "Omar", initial: "O", channel: "#229ED9", time: "8:20", msg: "obMsg4", unread: 0 },
];

const CARD = "w-full gap-3 rounded-[28px] border border-border bg-surface p-4";

function InboxMock() {
  const { t } = useTranslation();
  return (
    <>
      {MOCK_CHATS.map((chat, row) => (
        <Animated.View
          key={chat.name}
          entering={FadeInDown.delay(180 + row * 90).duration(380)}
          className="flex-row items-center gap-3"
        >
          <View className="h-11 w-11 items-center justify-center rounded-full bg-brand-soft">
            <Text className="font-sans-bold text-[16px] text-brand-dark">{chat.initial}</Text>
            <View
              style={{ backgroundColor: chat.channel }}
              className="absolute -bottom-0.5 -end-0.5 h-3.5 w-3.5 rounded-full border-2 border-surface"
            />
          </View>
          <View className="flex-1 gap-0.5">
            <View className="flex-row items-center justify-between">
              <Text className="font-sans-semibold text-[14px] text-ink" numberOfLines={1}>{chat.name}</Text>
              <Text className="font-sans text-[11.5px] text-faint">{chat.time}</Text>
            </View>
            <View className="flex-row items-center justify-between gap-2">
              <Text className="flex-1 font-sans text-[12.5px] text-muted" numberOfLines={1}>{t(chat.msg)}</Text>
              {chat.unread > 0 ? (
                <View className="h-5 min-w-[20px] items-center justify-center rounded-full bg-brand px-1.5">
                  <Text className="font-sans-bold text-[11px] text-white">{chat.unread}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </Animated.View>
      ))}
    </>
  );
}

function AiMock() {
  const { t } = useTranslation();
  return (
    <>
      <Animated.View entering={FadeInDown.delay(200).duration(380)} className="max-w-[82%] self-start rounded-2xl rounded-es-md bg-field px-3.5 py-2.5">
        <Text className="font-sans text-[13.5px] leading-[19px] text-ink">{t("obQ")}</Text>
      </Animated.View>
      <Animated.View entering={FadeInDown.delay(380).duration(380)} className="max-w-[88%] gap-1 self-end rounded-2xl rounded-ee-md bg-brand px-3.5 py-2.5">
        <View className="flex-row items-center gap-1.5">
          <Bot size={13} strokeWidth={2} color="#FFFFFF" />
          <Text className="font-sans-bold text-[11px] text-white">AI</Text>
        </View>
        <Text className="font-sans text-[13.5px] leading-[19px] text-white">{t("obA")}</Text>
      </Animated.View>
    </>
  );
}

function OrderMock() {
  const { t } = useTranslation();
  const lines = [
    { label: "obItem1", price: "$24.00" },
    { label: "obItem2", price: "$39.00" },
  ];
  return (
    <>
      <Animated.View entering={FadeInDown.delay(180).duration(380)} className="flex-row items-center gap-2">
        <ShoppingBag size={18} strokeWidth={1.8} color="#4B36B8" />
        <Text className="flex-1 font-sans-semibold text-[14.5px] text-ink">{t("obOrderTitle")}</Text>
        <Text className="font-sans text-[12px] text-faint">#1042</Text>
      </Animated.View>
      {lines.map((line, row) => (
        <Animated.View
          key={line.label}
          entering={FadeInDown.delay(260 + row * 90).duration(380)}
          className="flex-row items-center justify-between gap-3 rounded-xl bg-field px-3 py-2.5"
        >
          <Text className="flex-1 font-sans text-[13px] text-text2" numberOfLines={1}>{t(line.label)}</Text>
          <Text className="font-sans-semibold text-[13px] text-ink">{line.price}</Text>
        </Animated.View>
      ))}
      <Animated.View entering={FadeInDown.delay(460).duration(380)} className="flex-row items-center justify-between">
        <Text className="font-sans-semibold text-[13.5px] text-ink">{t("obTotal")}</Text>
        <Text className="font-sans-bold text-[16px] text-ink">$63.00</Text>
      </Animated.View>
      <Animated.View entering={FadeInDown.delay(540).duration(380)} className="flex-row items-center gap-1.5 self-start rounded-full bg-success-bg px-3 py-1.5">
        <Check size={13} strokeWidth={2.4} color="#15803D" />
        <Text className="font-sans-semibold text-[12px] text-success">{t("obConfirmed")}</Text>
      </Animated.View>
    </>
  );
}

function Illustration({
  page,
  index,
  scrollX,
  width,
}: {
  page: Page;
  index: number;
  scrollX: SharedValue<number>;
  width: number;
}) {
  const parallax = useAnimatedStyle(() => {
    const input = [(index - 1) * width, index * width, (index + 1) * width];
    return {
      opacity: interpolate(scrollX.value, input, [0, 1, 0], Extrapolation.CLAMP),
      transform: [
        {
          translateX: interpolate(scrollX.value, input, [width * 0.22, 0, -width * 0.22], Extrapolation.CLAMP),
        },
      ],
    };
  });

  return (
    <Animated.View style={[parallax, { width: Math.min(330, width - 48) }]} className="items-center">
      <View className={CARD}>
        {page.kind === "inbox" ? <InboxMock /> : page.kind === "ai" ? <AiMock /> : <OrderMock />}
      </View>
    </Animated.View>
  );
}

function Dot({ index, scrollX, width }: { index: number; scrollX: SharedValue<number>; width: number }) {
  const style = useAnimatedStyle(() => {
    const input = [(index - 1) * width, index * width, (index + 1) * width];
    return {
      opacity: interpolate(scrollX.value, input, [0.35, 1, 0.35], Extrapolation.CLAMP),
      transform: [{ scaleX: interpolate(scrollX.value, input, [0.34, 1, 0.34], Extrapolation.CLAMP) }],
    };
  });
  return <Animated.View style={style} className="h-2 w-6 rounded-full bg-brand" />;
}

export function OnboardingScreen() {
  const { t } = useTranslation();
  const isRtl = useIsRtl();
  const { mirror, scrollDirection, itemDirection } = getHorizontalRtlConfig(isRtl);
  const { width } = useWindowDimensions();
  const complete = useOnboardingStore((s) => s.complete);
  const listRef = useRef<FlatList<Page>>(null);
  const scrollX = useSharedValue(0);
  const [index, setIndex] = useState(0);
  // Horizontal pages only stretch sideways, so each page gets the measured list height to center its content.
  const [pageHeight, setPageHeight] = useState(0);

  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    setIndex(0);
  }, [isRtl]);

  const onScroll = useAnimatedScrollHandler((event) => {
    scrollX.value = event.contentOffset.x;
  });
  const onViewable = useRef(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    const first = viewableItems[0]?.index;
    if (first != null) setIndex(first);
  }).current;

  const finish = useCallback(() => {
    complete();
    router.replace("/(auth)/login");
  }, [complete]);

  const last = index === PAGES.length - 1;
  const next = () => {
    if (last) finish();
    else listRef.current?.scrollToIndex({ index: index + 1, animated: true });
  };

  return (
    <SafeAreaView className="flex-1 bg-page">
      <View className="min-h-[56px] flex-row items-center justify-between px-5 py-1.5">
        <LanguageButton />
        {last ? null : (
          <AnimatedPressable
            onPress={finish}
            accessibilityRole="button"
            accessibilityLabel={t("skip")}
            className="min-h-[44px] justify-center px-2"
          >
            <Text className="font-sans-semibold text-[14.5px] text-muted">{t("skip")}</Text>
          </AnimatedPressable>
        )}
      </View>

      <Animated.FlatList
        ref={listRef}
        data={PAGES}
        inverted={mirror}
        style={{ flex: 1, direction: scrollDirection }}
        contentContainerStyle={{ direction: scrollDirection }}
        onLayout={(e) => setPageHeight(Math.round(e.nativeEvent.layout.height))}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(page) => page.title}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item, index: i }) => (
          <View style={{ width, height: pageHeight || undefined, direction: itemDirection }} className="items-center justify-center gap-10 px-8">
            <Illustration page={item} index={i} scrollX={scrollX} width={width} />
            {index === i ? (
              <Animated.View
                key={`copy-${i}`}
                entering={FadeInUp.delay(160).duration(420)}
                className="items-center gap-3"
              >
                <Text
                  accessibilityRole="header"
                  className="text-center font-sans-bold text-[24px] leading-[30px] text-ink"
                >
                  {t(item.title)}
                </Text>
                <Text className="max-w-[320px] text-center font-sans text-[14.5px] leading-[22px] text-muted">
                  {t(item.body)}
                </Text>
              </Animated.View>
            ) : (
              <View className="h-[110px]" />
            )}
          </View>
        )}
      />

      <View className="gap-6 px-5 pb-6">
        <View
          className="flex-row items-center justify-center gap-1.5"
          accessibilityLabel={t("pageOf", { page: index + 1, total: PAGES.length })}
        >
          {PAGES.map((page, i) => (
            <Dot key={page.title} index={i} scrollX={scrollX} width={width} />
          ))}
        </View>
        <SazButton label={last ? t("getStarted") : t("next")} onPress={next} pill />
      </View>
    </SafeAreaView>
  );
}
