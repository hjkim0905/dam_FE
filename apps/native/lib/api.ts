import Constants from "expo-constants";
import { strings } from "./locale";
import { ApiError } from "./errors";

export { ApiError, isSessionGone } from "./errors";

const API_URL: string = Constants.expoConfig?.extra?.apiUrl;
const VERSION: string = Constants.expoConfig?.version ?? "";

export type Profile = {
  id: number;
  name: string | null;
  onboarded: boolean;
};

export type Session = {
  accessToken: string;
  user: Profile;
};

async function call<T>(path: string, init: RequestInit & { token?: string } = {}) {
  const { token, ...rest } = init;
  let response: Response;

  try {
    response = await fetch(`${API_URL}/${path}`, {
      ...rest,
      headers: {
        "Content-Type": "application/json",
        "X-App-Version": VERSION,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...rest.headers,
      },
    });
  } catch {
    throw new ApiError("OFFLINE", strings().checkConnection);
  }

  if (response.status === 204) return undefined as T;

  const body: unknown = await response.json().catch(() => null);
  if (response.ok) return body as T;

  // 서버는 실패만 감싼다. 코드가 있어야 화면이 분기할 수 있다.
  const { code, message } =
    (body as { code?: string; message?: string } | null) ?? {};
  throw new ApiError(code ?? "UNREADABLE", message ?? strings().tryLater);
}

export function signInWithApple(input: {
  identityToken: string;
  authorizationCode?: string;
  fullName?: string;
}) {
  return call<Session>("auth/apple", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function fetchProfile(token: string) {
  return call<Profile>("me", { token });
}

export function completeOnboarding(
  token: string,
  input: { name: string; termsAgreed: boolean; privacyAgreed: boolean }
) {
  return call<Profile>("me/onboarding", {
    method: "POST",
    token,
    body: JSON.stringify(input),
  });
}

export function registerPush(
  token: string,
  input: { token: string; lang: string },
  zone: string
) {
  return call<void>("push/token", {
    method: "PUT",
    token,
    headers: { "X-Timezone": zone },
    body: JSON.stringify(input),
  });
}

export function unregisterPush(token: string, pushToken: string) {
  return call<void>("push/token", {
    method: "DELETE",
    token,
    body: JSON.stringify({ token: pushToken }),
  });
}
