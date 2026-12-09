// Modulo nativo locale (solo Android): chat vocale dell'assistente sempre in ascolto, anche con l'app in background.
// Servizio in primo piano col microfono (notifica fissa con Stop), riconoscimento vocale e voce del telefono,
// interruzione appena parli mentre l'assistente risponde.
import { requireOptionalNativeModule } from 'expo';
export type VoiceEvent = { ev: 'started' | 'ready' | 'partial' | 'final' | 'speaking' | 'spoken' | 'bargein' | 'stopped' | 'error'; text?: string; message?: string; user?: boolean };
type Voicex = {
  start(name: string): Promise<boolean>;
  say(text: string): void;
  hush(): void;
  stop(): void;
  status(text: string): void;
  running(): boolean;
  addListener(name: 'onVoice', cb: (e: VoiceEvent) => void): { remove(): void };
};
export default requireOptionalNativeModule<Voicex>('Voicex');
