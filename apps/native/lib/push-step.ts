export type PermissionStatus = "granted" | "denied" | "undetermined";

export type PushStep = "register" | "ask" | "open-settings" | "skip";

/**
 * 권한 창은 iOS 가 한 번만 띄워 준다. 이유를 모른 채 거절하면 되돌릴 길이 설정 앱뿐이라
 * 앱을 켤 때가 아니라 웹이 "지금 물어도 된다"고 할 때만 묻는다.
 */
export function pushStep(status: PermissionStatus, askable: boolean): PushStep {
  if (status === "granted") return "register";
  if (!askable) return "skip";
  return status === "undetermined" ? "ask" : "open-settings";
}
