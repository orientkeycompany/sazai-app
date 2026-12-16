jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

import { formatApiError } from "../httpClient";
import { AuthError, NetworkError, ServerError } from "@/data/models/auth";

const t = (key: string) => key;

describe("formatApiError", () => {
  it("maps cancelled AuthError to errSignInCancelled", () => {
    expect(formatApiError(new AuthError("cancelled"), t)).toBe("errSignInCancelled");
  });

  it("maps NetworkError to errConnectionFailed", () => {
    expect(formatApiError(new NetworkError(), t)).toBe("errConnectionFailed");
  });

  it("prefers serverMessage when present on AuthError or ServerError", () => {
    expect(formatApiError(new AuthError("validation", "Custom server error"), t)).toBe(
      "Custom server error",
    );
    expect(formatApiError(new ServerError(500, "Upstream failure"), t)).toBe("Upstream failure");
  });
});
