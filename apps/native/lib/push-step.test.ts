import assert from "node:assert/strict";
import test from "node:test";
import { pushStep } from "./push-step";

test("이미 허용했으면 물을 것 없이 토큰을 등록한다", () => {
  assert.equal(pushStep("granted", false), "register");
  assert.equal(pushStep("granted", true), "register");
});

test("앱을 켤 때는 묻지 않는다", () => {
  assert.equal(pushStep("undetermined", false), "skip");
  assert.equal(pushStep("denied", false), "skip");
});

test("물어도 되는 때 아직 안 정했으면 묻는다", () => {
  assert.equal(pushStep("undetermined", true), "ask");
});

test("이미 거절했으면 iOS 가 다시 묻지 않으니 설정 앱으로 보낸다", () => {
  assert.equal(pushStep("denied", true), "open-settings");
});
