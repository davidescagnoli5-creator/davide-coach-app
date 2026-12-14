// Modulo nativo locale (solo Android): immagini condivise verso Meridian da un'altra app (es. report di Starfit → Condividi → Meridian).
import { requireOptionalNativeModule } from 'expo';
type Sharex = {
  // immagini dell'ultima condivisione ricevuta, come data URL JPEG/PNG; una volta lette vengono svuotate
  take(): Promise<string[]>;
  addListener(event: 'onShare', cb: () => void): { remove(): void };
};
export default requireOptionalNativeModule<Sharex>('Sharex');
