export type PermissionStatus = "granted" | "denied" | "undetermined";

export type PushStep = "register" | "ask" | "open-settings" | "skip";

/** launch: 로그인 후 홈이 처음 그려졌을 때. button: 내 정보 시트의 알림 켜기. */
export type PushTrigger = "launch" | "button";

/**
 * 권한 창은 iOS 가 한 번만 띄워 준다. 이미 거절한 사람을 설정 앱으로 보내는 것은
 * 그 사람이 직접 알림 켜기를 눌렀을 때뿐이다. 앱을 켤 때마다 설정 앱이 열리면 안 된다.
 */
export function pushStep(status: PermissionStatus, trigger: PushTrigger): PushStep {
  if (status === "granted") return "register";
  if (status === "undetermined") return "ask";
  return trigger === "button" ? "open-settings" : "skip";
}
