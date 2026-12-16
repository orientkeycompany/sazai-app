import { getHorizontalRtlConfig, rtlFlipStyle, rtlInputStyle } from "../rtlScroll";

describe("getHorizontalRtlConfig", () => {
  it("mirrors RTL on iOS/Android when native I18nManager is LTR", () => {
    expect(getHorizontalRtlConfig(true, "ios", false)).toEqual({
      mirror: true,
      scrollDirection: "ltr",
      itemDirection: "rtl",
    });
    expect(getHorizontalRtlConfig(true, "android", false)).toEqual({
      mirror: true,
      scrollDirection: "ltr",
      itemDirection: "rtl",
    });
  });

  it("does not mirror LTR on iOS/Android when native I18nManager is LTR", () => {
    expect(getHorizontalRtlConfig(false, "ios", false)).toEqual({
      mirror: false,
      scrollDirection: "ltr",
      itemDirection: "ltr",
    });
  });

  it("handles devices where native I18nManager is already RTL", () => {
    expect(getHorizontalRtlConfig(true, "ios", true)).toEqual({
      mirror: false,
      scrollDirection: "rtl",
      itemDirection: "rtl",
    });
    expect(getHorizontalRtlConfig(false, "android", true)).toEqual({
      mirror: true,
      scrollDirection: "rtl",
      itemDirection: "ltr",
    });
  });

  it("never mirrors on web and keeps matching scroll/item direction", () => {
    expect(getHorizontalRtlConfig(true, "web", false)).toEqual({
      mirror: false,
      scrollDirection: "rtl",
      itemDirection: "rtl",
    });
    expect(getHorizontalRtlConfig(false, "web", false)).toEqual({
      mirror: false,
      scrollDirection: "ltr",
      itemDirection: "ltr",
    });
  });
});

describe("rtlInputStyle", () => {
  it("aligns right with rtl writingDirection in RTL mode", () => {
    expect(rtlInputStyle(true)).toEqual({
      writingDirection: "rtl",
      textAlign: "right",
    });
  });

  it("aligns left with ltr writingDirection in LTR mode", () => {
    expect(rtlInputStyle(false)).toEqual({
      writingDirection: "ltr",
      textAlign: "left",
    });
  });

  it("forces LTR when forceLtr is true even in RTL mode", () => {
    expect(rtlInputStyle(true, true)).toEqual({
      writingDirection: "ltr",
      textAlign: "left",
    });
  });
});

describe("rtlFlipStyle", () => {
  it("mirrors horizontally in RTL and returns undefined in LTR", () => {
    expect(rtlFlipStyle(true)).toEqual({ transform: [{ scaleX: -1 }] });
    expect(rtlFlipStyle(false)).toBeUndefined();
  });
});
