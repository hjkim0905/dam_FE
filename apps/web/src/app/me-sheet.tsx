/** @jsxImportSource @emotion/react */
"use client";

import { css } from "@emotion/react";
import { currentLocale, strings } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { EVENT } from "@/lib/analytics";
import { renameMe } from "@/lib/api/me";
import { changePushSettings, fetchPushSettings } from "@/lib/api/push";
import type { PushChange, PushSettings } from "@/lib/api/push";
import { askForPush, canAskForPush, subscribeToNative } from "@/lib/bridge";
import { track } from "@/lib/track";
import { monthDayLabel } from "@/lib/entries";
import { cleanName } from "@/lib/profile";
import { useSession } from "./session";
import Sheet from "./sheet";
import TimeWheel from "./time-wheel";

export default function MeSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { profile, refresh } = useSession();
  const [name, setName] = useState("");
  const [push, setPush] = useState<PushSettings | null>(null);
  const [pickingTime, setPickingTime] = useState(false);

  useEffect(() => {
    setPickingTime(false);
    if (!open || !canAskForPush()) return undefined;
    const load = () =>
      void fetchPushSettings()
        .then(setPush)
        .catch(() => setPush(null));
    load();
    // 권한 창은 네이티브가 띄운다. 허용이 끝났다는 소식을 받아야 이 칸을 다시 그린다.
    return subscribeToNative((message) => {
      if (message.type === "PUSH_CHANGED") load();
    });
  }, [open]);

  const changePush = (change: PushChange) => {
    if (!push) return;
    setPush({ ...push, ...change });
    if (change.dailyTime)
      track(EVENT.notificationTimeSet, { time: change.dailyTime });
    if (change.dailyEnabled !== undefined)
      track(EVENT.notificationToggled, {
        kind: "daily",
        enabled: change.dailyEnabled,
      });
    if (change.partnerEnabled !== undefined)
      track(EVENT.notificationToggled, {
        kind: "partner",
        enabled: change.partnerEnabled,
      });
    void changePushSettings(change)
      .then(setPush)
      .catch(() => setPush(push));
  };

  // 방 시트와 같은 이유로 열 때마다 다시 묻는다. 탭마다 웹뷰가 따로 살아서
  // 다른 탭에서 담거나 방을 맺어도 이 탭의 숫자는 그대로다.
  useEffect(() => {
    if (!open) return;
    setName(profile.name ?? "");
    void refresh();
    // 열리는 순간의 이름만 채운다. refresh 가 이름을 바꾸면 타이핑 중에 덮인다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // 상대에게 보일 이름이라 빈 채로 두면 방에서 누가 누군지 알 수 없다.
  // 고친 것이 없으면 보내지 않는다. 시트를 열었다 닫기만 해도 요청이 나간다.
  const s = strings();

  const keep = () => {
    const next = cleanName(name);
    if (next === profile.name) return;
    track(EVENT.nameChanged, { had_name: profile.name !== null });
    void renameMe(next).then(refresh);
  };

  return (
    <>
      <Sheet open={open} label={s.me} fill={false} onClose={onClose}>
        <h2 css={titleStyle}>{s.me}</h2>

        <label css={fieldStyle}>
          <span css={labelStyle}>{s.name}</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={keep}
            placeholder={s.nameHint}
            maxLength={12}
            css={inputStyle}
          />
        </label>

        <dl css={statsStyle}>
          <div>
            <dt>{s.keptColors}</dt>
            <dd>{s.countOfColors(profile.keptCount)}</dd>
          </div>
          <div>
            <dt>{s.firstKept}</dt>
            <dd>
              {profile.firstKeptDate
                ? monthDayLabel(profile.firstKeptDate, currentLocale())
                : s.none}
            </dd>
          </div>
        </dl>

        {push && (
          <section css={pushStyle} aria-label={s.notifications}>
            <h3 css={labelStyle}>{s.notifications}</h3>
            {push.registered && (
              <dl css={statsStyle}>
                <div>
                  <dt>{s.dailyReminder}</dt>
                  <dd css={rowControls}>
                    {push.dailyEnabled && (
                      <button
                        type="button"
                        aria-haspopup="dialog"
                        onClick={() => setPickingTime(true)}
                        css={textButtonStyle}
                      >
                        {push.dailyTime}
                      </button>
                    )}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={push.dailyEnabled}
                      aria-label={s.dailyReminder}
                      onClick={() =>
                        changePush({ dailyEnabled: !push.dailyEnabled })
                      }
                      css={switchStyle}
                    />
                  </dd>
                </div>
              </dl>
            )}
            {push.registered && profile.room?.partner && (
              <dl css={statsStyle}>
                <div>
                  <dt>{s.partnerReminder}</dt>
                  <dd>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={push.partnerEnabled}
                      aria-label={s.partnerReminder}
                      onClick={() =>
                        changePush({ partnerEnabled: !push.partnerEnabled })
                      }
                      css={switchStyle}
                    />
                  </dd>
                </div>
              </dl>
            )}
            {!push.registered && (
              <div css={offStyle}>
                <p>{s.notificationsOff}</p>
                <button
                  type="button"
                  onClick={askForPush}
                  css={textButtonStyle}
                >
                  {s.allowNotifications}
                </button>
              </div>
            )}
          </section>
        )}
      </Sheet>

      {/* 내 정보 시트 안에 두지 않는다. 시트는 transform 으로 올라와서 그 안의 fixed 가
        화면이 아니라 시트에 붙는다. 형제로 두면 뒤에 그려진 쪽이 위에 겹친다. */}
      <Sheet
        open={open && pickingTime && Boolean(push?.dailyEnabled)}
        label={s.dailyReminder}
        fill={false}
        onClose={() => setPickingTime(false)}
      >
        {push && (
          <TimeWheel
            time={push.dailyTime}
            hourLabel={s.hour}
            minuteLabel={s.minute}
            onChange={(dailyTime) => changePush({ dailyTime })}
          />
        )}
      </Sheet>
    </>
  );
}

const titleStyle = css`
  margin: 0.5rem 0 1.75rem;
  font-size: 1.75rem;
  font-weight: 400;
  letter-spacing: -0.02em;
`;

const fieldStyle = css`
  display: block;
  margin-bottom: 2rem;
`;

const labelStyle = css`
  display: block;
  margin-bottom: 0.5rem;
  font-size: 0.875rem;
  color: var(--color-muted);
`;

const inputStyle = css`
  width: 100%;
  padding: 0.75rem 0;
  border: none;
  border-bottom: 0.0625rem solid var(--color-faint);
  background: none;
  color: inherit;
  font: inherit;
  outline: none;
  transition: border-color var(--duration-fast) linear;

  &::placeholder {
    color: var(--color-muted);
  }

  &:focus {
    border-bottom-color: var(--color-foreground);
  }
`;

const statsStyle = css`
  margin: 0;

  div {
    display: flex;
    justify-content: space-between;
    padding: 0.75rem 0;
    border-bottom: 0.0625rem solid var(--color-faint);
  }

  dt {
    font-size: 0.875rem;
    color: var(--color-muted);
  }

  dd {
    margin: 0;
    font-size: 0.875rem;
  }
`;

const pushStyle = css`
  margin-top: 2rem;

  h3 {
    margin: 0;
    font-weight: 400;
  }
`;

const rowControls = css`
  display: flex;
  align-items: center;
  gap: 1rem;
`;

const textButtonStyle = css`
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  font-size: 0.875rem;
`;

/* 크롬이 아니라 시트 안의 콘텐츠라 웹이 그린다. 색은 무채색만 쓴다. */
const switchStyle = css`
  position: relative;
  flex-shrink: 0;
  width: 3rem;
  height: 1.75rem;
  padding: 0;
  border: none;
  border-radius: 1rem;
  background: var(--color-faint);
  transition: background var(--duration-fast) linear;

  &::after {
    content: "";
    position: absolute;
    top: 0.1875rem;
    left: 0.1875rem;
    width: 1.375rem;
    height: 1.375rem;
    border-radius: 50%;
    background: var(--color-background);
    box-shadow: 0 0.0625rem 0.1875rem oklch(0% 0 0 / 0.2);
    transition: transform var(--duration-fast) ease-out;
  }

  &[aria-checked="true"] {
    background: var(--color-foreground);
  }

  &[aria-checked="true"]::after {
    transform: translateX(1.25rem);
  }
`;

const offStyle = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 0;
  border-bottom: 0.0625rem solid var(--color-faint);

  p {
    margin: 0;
    font-size: 0.875rem;
    color: var(--color-muted);
    word-break: keep-all;
  }

  button {
    flex-shrink: 0;
  }
`;
