// Modulo nativo locale (solo Android): calendario con il colore vero di ogni evento e i colori di Google.
import { requireOptionalNativeModule } from 'expo';
export type CalxInstance = { id: string; s: number; e: number; t: string; loc: string; allDay: boolean; color: string; calId: string; cal: string; free: boolean; rec: boolean; notes: string; canceled: boolean; colorKey: string };
export type CalxCalendar = { id: string; title: string; color: string; acc: string; accType: string; owner: string; level: number; visible: boolean; primary: boolean };
type Calx = {
  instances(from: number, to: number): Promise<CalxInstance[]>;
  calendars(): Promise<CalxCalendar[]>;
  colors(accountName: string, accountType: string): Promise<{ key: string; color: string }[]>;
  setColor(eventId: string, key: string, color: number): Promise<number>;
  sync(): Promise<number>;
};
export default requireOptionalNativeModule<Calx>('Calx');
