import { vi } from "vitest";

export function jsonRequest(url: string, body: unknown, token = "token") {
  return new Request(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
}

export function authorizedRequest(url: string, token = "token") {
  return new Request(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function formRequest(url: string, form: FormData, token = "token") {
  return new Request(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
}

export function queryBuilder(finalValue: unknown = { data: null, error: null }) {
  const builder: Record<string, unknown> = {};
  const chain = [
    "select",
    "eq",
    "ilike",
    "is",
    "gte",
    "in",
    "order",
    "limit",
    "insert",
    "update",
    "upsert",
    "single",
    "maybeSingle",
  ];

  chain.forEach((method) => {
    builder[method] = vi.fn(() => builder);
  });

  builder.then = (resolve: (value: unknown) => unknown) => Promise.resolve(finalValue).then(resolve);
  return builder as Record<string, any>;
}

export function makeSupabase(tableMap: Record<string, unknown>) {
  return {
    from: vi.fn((table: string) => {
      const value = tableMap[table];
      return typeof value === "function" ? value() : value;
    }),
    auth: {
      admin: {
        createUser: vi.fn(),
        updateUserById: vi.fn(),
        deleteUser: vi.fn(),
      },
    },
    storage: {
      from: vi.fn(() => ({
        upload: vi.fn().mockResolvedValue({ data: { path: "audio.mp3" }, error: null }),
        createSignedUrl: vi.fn().mockResolvedValue({ data: { signedUrl: "https://signed.example/audio.mp3" }, error: null }),
      })),
    },
  };
}
