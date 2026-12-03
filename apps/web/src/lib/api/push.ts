import { call } from './client';

export type PushSettings = {
  registered: boolean;
  dailyEnabled: boolean;
  dailyTime: string;
  partnerEnabled: boolean;
};

export type PushChange = Partial<Pick<PushSettings, 'dailyEnabled' | 'dailyTime' | 'partnerEnabled'>>;

export function fetchPushSettings(): Promise<PushSettings> {
  return call<PushSettings>('get', 'push/settings');
}

export function changePushSettings(change: PushChange): Promise<PushSettings> {
  return call<PushSettings>('patch', 'push/settings', { json: change });
}
