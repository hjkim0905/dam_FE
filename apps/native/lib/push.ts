import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Linking from "expo-linking";
import { getCalendars } from "expo-localization";
import * as Notifications from "expo-notifications";
import { registerPush, unregisterPush } from "./api";
import { EVENT, track } from "./analytics";
import { currentLocale } from "./locale";
import { pushStep } from "./push-step";
import type { PushTrigger } from "./push-step";

const PROJECT_ID: string | undefined = Constants.expoConfig?.extra?.eas?.projectId;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

let registered: string | null = null;

/**
 * 탭마다 웹뷰가 따로 떠서 이 함수도 탭 수만큼 불린다. 묻고 등록하는 일은 앱을 켤 때 한 번이면 된다.
 * 이미 허용한 사람의 토큰을 다시 보내는 이유는 시간대가 바뀌었을 수 있어서다(여행).
 */
let launchSync: Promise<boolean> | null = null;

export function syncPushOnLaunch(session: string): Promise<boolean> {
  launchSync ??= syncPush(session, "launch");
  return launchSync;
}

/** 등록까지 끝났으면 true. 웹이 설정 화면을 다시 그릴지 정하는 데 쓴다. */
export async function syncPush(session: string, trigger: PushTrigger): Promise<boolean> {
  // 시뮬레이터는 푸시 토큰을 못 받는다. EAS 프로젝트가 없으면 Expo 가 토큰을 안 준다.
  if (!Device.isDevice || !PROJECT_ID) return false;

  try {
    const { status } = await Notifications.getPermissionsAsync();
    const step = pushStep(status, trigger);
    if (step === "skip") return false;
    if (step === "open-settings") {
      await Linking.openSettings();
      return false;
    }
    if (step === "ask") {
      track(EVENT.pushAsked, { trigger });
      const answer = await Notifications.requestPermissionsAsync();
      track(EVENT.pushAnswered, { granted: answer.granted });
      if (!answer.granted) return false;
    }

    const { data } = await Notifications.getExpoPushTokenAsync({ projectId: PROJECT_ID });
    const zone = getCalendars()[0]?.timeZone ?? "Asia/Seoul";
    await registerPush(session, { token: data, lang: currentLocale() }, zone);
    registered = data;
    return true;
  } catch {
    // 알림을 못 켠 것으로 앱 사용이 막히면 안 된다. 다음 실행에 다시 시도한다.
    return false;
  }
}

/** 로그아웃한 기기로 남의 알림이 가지 않게, 세션을 버리기 전에 부른다. */
export async function forgetPush(session: string): Promise<void> {
  if (!registered) return;
  await unregisterPush(session, registered).catch(() => {});
  registered = null;
  launchSync = null;
}

export function trackPushOpens(): () => void {
  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    const kind = response.notification.request.content.data?.kind;
    track(EVENT.pushOpened, { kind: typeof kind === "string" ? kind : "unknown" });
  });
  return () => subscription.remove();
}
