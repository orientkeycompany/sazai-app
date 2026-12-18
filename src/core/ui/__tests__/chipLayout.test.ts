import { splitChips } from "../chipLayout";

const chips = [{ key: "all" }, { key: "waiting" }, { key: "mine" }, { key: "unread" }, { key: "closed" }];
const keys = (list: { key: string }[]) => list.map((c) => c.key);
const widths = { all: 100, waiting: 130, mine: 95, unread: 110, closed: 100 };

describe("splitChips", () => {
  it("shows every chip when no limit is set", () => {
    expect(keys(splitChips(chips, "all", undefined).chips)).toEqual(keys(chips));
  });

  it("before measuring, shows the first chips and moves the rest behind the more button", () => {
    const { chips: visible, overflow } = splitChips(chips, "all", 3);
    expect(keys(visible)).toEqual(["all", "waiting", "mine"]);
    expect(keys(overflow)).toEqual(["unread", "closed"]);
  });

  it("keeps the selected chip visible even when it lives in the overflow", () => {
    expect(keys(splitChips(chips, "closed", 3).chips)).toEqual(["all", "waiting", "closed"]);
  });

  it("drops chips that do not fit the measured width, so none is cut off", () => {
    // 402 pt screen: 3 chips need 100 + 130 + 95 + 16 = 341 pt, more than the 318 pt left beside the button.
    const { chips: visible, overflow } = splitChips(chips, "all", 3, widths, 402);
    expect(keys(visible)).toEqual(["all", "waiting"]);
    expect(keys(overflow)).toEqual(["mine", "unread", "closed"]);
  });

  it("shows all three when a wider screen has room", () => {
    expect(keys(splitChips(chips, "all", 3, widths, 600).chips)).toEqual(["all", "waiting", "mine"]);
  });

  it("collapses a short row that is still too wide instead of clipping its last chip", () => {
    // 300 pt leaves 216 pt beside the button: "all" + "waiting" need 238, so only "all" stays.
    const { chips: visible, overflow } = splitChips(chips.slice(0, 3), "all", 3, widths, 300);
    expect(keys(visible)).toEqual(["all"]);
    expect(keys(overflow)).toEqual(["waiting", "mine"]);
  });

  it("shows a short row in full when it fits", () => {
    expect(splitChips(chips.slice(0, 3), "all", 3, widths, 402).overflow).toEqual([]);
  });
});
