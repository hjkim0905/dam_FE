import assert from "node:assert/strict";
import test from "node:test";
import { pushStep } from "./push-step";

test("이미 허용했으면 물을 것 없이 토큰을 등록한다", () => {
  assert.equal(pushStep("granted", "launch"), "register");
  assert.equal(pushStep("granted", "button"), "register");
});

test("아직 안 정했으면 홈에 처음 들어왔을 때 묻는다", () => {
  assert.equal(pushStep("undetermined", "launch"), "ask");
  assert.equal(pushStep("undetermined", "button"), "ask");
});

test("거절한 사람에게 앱을 켤 때마다 설정 앱을 열지 않는다", () => {
  assert.equal(pushStep("denied", "launch"), "skip");
});

test("거절한 사람이 직접 알림 켜기를 누르면 iOS 가 다시 묻지 않으니 설정 앱으로 보낸다", () => {
  assert.equal(pushStep("denied", "button"), "open-settings");
});
