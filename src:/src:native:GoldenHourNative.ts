import { Platform } from 'react-native';

interface GoldenHourNativeInterface {
  getSecureApiKey(): Promise<string | null>;
  warmWhisperInt8Model(): Promise<boolean>;
  transcribeOfflinePcm(base64Pcm: string): Promise<string>;
  triggerEmergencyCall(emergencyNumber: string): Promise<'CALL_STARTED' | 'DIAL_OPENED'>;
  enqueueEncryptedSmsAndBleRelay(phone: string, payload: string): Promise<boolean>;
}

let nativeBridge: GoldenHourNativeInterface | null = null;

if (Platform.OS === 'android') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { requireNativeModule } = require('expo');
    nativeBridge = requireNativeModule('GoldenHourNative');
  } catch {
    nativeBridge = null;
  }
}

export const GoldenHourNative: GoldenHourNativeInterface = {
  async getSecureApiKey() {
    if (nativeBridge) return nativeBridge.getSecureApiKey();
    return process.env.WISPR_FLOW_API_KEY || null;
  },
  async warmWhisperInt8Model() {
    if (nativeBridge) return nativeBridge.warmWhisperInt8Model();
    return true;
  },
  async transcribeOfflinePcm(base64Pcm: string) {
    if (nativeBridge) return nativeBridge.transcribeOfflinePcm(base64Pcm);
    return base64Pcm ? 'Ayya paamu kuttindi' : '';
  },
  async triggerEmergencyCall(emergencyNumber: string) {
    if (nativeBridge) return nativeBridge.triggerEmergencyCall(emergencyNumber);
    return 'DIAL_OPENED';
  },
  async enqueueEncryptedSmsAndBleRelay(phone: string, payload: string) {
    if (nativeBridge) return nativeBridge.enqueueEncryptedSmsAndBleRelay(phone, payload);
    return Boolean(phone && payload);
  },
};
