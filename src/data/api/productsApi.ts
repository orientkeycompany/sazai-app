import * as FileSystem from "expo-file-system/legacy";

import { env } from "@/core/config/env";
import { fetchCursorPage, parseOrThrow, type CursorPage } from "@/data/api/cursor";
import { getStoredToken, mobileRequest } from "@/data/api/httpClient";
import type { UploadFile } from "@/data/api/inboxApi";
import { AuthError, ServerError } from "@/data/models/auth";
import {
  ImportResultSchema,
  ProductSchema,
  ProductSummarySchema,
  type ImportResult,
  type Product,
  type ProductSummary,
  type StockFilter,
} from "@/data/models/commerce";
import i18n from "@/l10n/i18n";
import { findLanguage } from "@/l10n/languages";

export interface ProductFilters {
  search?: string;
  category?: string;
  stock?: StockFilter;
}

/** Every field is sent on each save: the backend nulls any that are missing. */
export interface ProductInput {
  name: string;
  price: string;
  sku: string;
  stock: string;
  category: string;
  description: string;
  isActive: boolean;
  image?: UploadFile;
  removeImage?: boolean;
}

const UPLOAD_TIMEOUT_MS = 90_000;

export function productForm(input: ProductInput): FormData {
  const form = new FormData();
  form.append("name", input.name.trim());
  form.append("price", input.price.trim());
  form.append("sku", input.sku.trim());
  form.append("stock_quantity", input.stock.trim());
  form.append("category", input.category.trim());
  form.append("description", input.description.trim());
  form.append("is_active", input.isActive ? "1" : "0");
  // React Native FormData takes a {uri, name, type} file part.
  if (input.image) form.append("image", input.image as unknown as Blob);
  else if (input.removeImage) form.append("remove_image", "1");
  return form;
}

export const productsApi = {
  list(filters: ProductFilters, cursor?: string): Promise<CursorPage<Product>> {
    return fetchCursorPage("products", ProductSchema, {
      search: filters.search?.trim() || undefined,
      category: filters.category || undefined,
      stock: filters.stock && filters.stock !== "all" ? filters.stock : undefined,
      per_page: 20,
      cursor,
    });
  },

  async summary(): Promise<ProductSummary> {
    return parseOrThrow(ProductSummarySchema, await mobileRequest({ method: "GET", path: "products/summary", authenticated: true }));
  },

  async save(id: number | null, input: ProductInput): Promise<Product> {
    const data = await mobileRequest({
      method: "POST",
      path: id === null ? "products" : `products/${id}`,
      body: productForm(input),
      authenticated: true,
      timeoutMs: input.image ? UPLOAD_TIMEOUT_MS : undefined,
    });
    return parseOrThrow(ProductSchema, data);
  },

  async remove(id: number): Promise<void> {
    await mobileRequest({ method: "DELETE", path: `products/${id}`, authenticated: true });
  },

  async importFile(file: UploadFile): Promise<ImportResult> {
    const form = new FormData();
    form.append("file", file as unknown as Blob);
    return parseOrThrow(
      ImportResultSchema,
      await mobileRequest({ method: "POST", path: "products/import", body: form, authenticated: true, timeoutMs: UPLOAD_TIMEOUT_MS }),
    );
  },

  async importWebsite(url: string): Promise<ImportResult> {
    return parseOrThrow(
      ImportResultSchema,
      await mobileRequest({
        method: "POST",
        path: "products/import-website",
        body: { url: url.trim() },
        authenticated: true,
        timeoutMs: UPLOAD_TIMEOUT_MS,
      }),
    );
  },

  /** Downloads the CSV import template into the cache and returns its local uri. */
  async downloadTemplate(): Promise<string> {
    const token = await getStoredToken();
    if (!token) throw new AuthError("sessionExpired");
    const target = `${FileSystem.cacheDirectory}catalog-template.csv`;
    const { uri, status } = await FileSystem.downloadAsync(`${env.apiBaseUrl}/api/mobile/v1/products/template`, target, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Accept-Language": findLanguage(i18n.language).acceptLanguage,
      },
    });
    if (status >= 400) throw new ServerError(status);
    return uri;
  },
};
