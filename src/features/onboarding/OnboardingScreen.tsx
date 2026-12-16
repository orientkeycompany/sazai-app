import { router } from "expo-router";
import { Bot, Inbox, ShoppingBag, type LucideIcon } from "lucide-react-native";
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
  ZoomIn,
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
  Icon: LucideIcon;
  rows: number;
}

const PAGES: Page[] = [
  { title: "onb1Title", body: "onb1Body", Icon: Inbox, rows: 4 },
  { title: "onb2Title", body: "onb2Body", Icon: Bot, rows: 3 },
  { title: "onb3Title", body: "onb3Body", Icon: ShoppingBag, rows: 3 },
];

const ROW_WIDTHS = ["w-[72%]", "w-[54%]", "w-[64%]", "w-[40%]"];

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
  const { Icon } = page;

  return (
    <Animated.View style={parallax} className="items-center">
      <View className="w-[280px] gap-3 rounded-[28px] border border-border bg-surface p-5">
        <Animated.View
          entering={ZoomIn.delay(120).springify().damping(14)}
          className="h-16 w-16 items-center justify-center self-start rounded-full bg-brand-soft"
        >
          <Icon size={30} strokeWidth={1.6} color="#4B36B8" />
        </Animated.View>
        {Array.from({ length: page.rows }).map((_, row) => (
          <Animated.View
            key={row}
            entering={FadeInDown.delay(220 + row * 90).duration(380)}
            className="flex-row items-center gap-3"
          >
            <View className="h-8 w-8 rounded-full bg-field" />
            <View className={`h-3 rounded-full bg-divider ${ROW_WIDTHS[row % ROW_WIDTHS.length]}`} />
          </Animated.View>
        ))}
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
