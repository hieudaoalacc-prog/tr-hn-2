export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run(): Promise<{success: boolean; meta: {changes?: number}}>;
  all<T = Record<string, unknown>>(): Promise<{results: T[]; success: boolean}>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<T[]>;
}

export interface R2Range {
  offset?: number;
  length?: number;
  suffix?: number;
}

export interface R2HttpMetadata {
  contentType?: string;
}

export interface R2Object {
  key: string;
  size: number;
  httpMetadata?: R2HttpMetadata;
  range?: {offset: number; length: number};
}

export interface R2ObjectBody extends R2Object {
  body: ReadableStream<Uint8Array>;
}

export interface R2Bucket {
  get(key: string, options?: {range?: R2Range}): Promise<R2ObjectBody | null>;
  put(
    key: string,
    value: ArrayBuffer | ArrayBufferView | ReadableStream<Uint8Array> | string,
    options?: {httpMetadata?: R2HttpMetadata},
  ): Promise<R2Object | null>;
  delete(keys: string | string[]): Promise<void>;
}

export interface Env {
  ASSETS?: {fetch(request: Request): Promise<Response>};
  DB?: D1Database;
  MEDIA_BUCKET?: R2Bucket;
  ADMIN_PASSCODE?: string;
  SESSION_SECRET?: string;
}

export interface PagesContext<P extends Record<string, string | string[]> = Record<string, string>> {
  request: Request;
  env: Env;
  params: P;
  waitUntil(promise: Promise<unknown>): void;
}
