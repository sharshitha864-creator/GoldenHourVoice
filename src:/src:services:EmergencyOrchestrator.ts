import * as Location from 'expo-location';
import { GoldenHourNative } from '../native/GoldenHourNative';

export interface DispatchReport {
  callAction: 'DIRECT_CALL_STARTED' | 'FALLBACK_ACTION_DIAL_READY';
  locationSource: 'LIVE_GPS' | 'CACHED_GPS' | 'VILLAGE_LANDMARK';
  coordinatesOrLandmark: string;
  smsQueueStatus: 'QUEUED_WITH_RETRY_AND_BLE_BEACON';
}

export async function triggerEmergencyDispatch(
  category: string,
  ashaPhone: string,
  fallbackLandmark: string,
  biteTimestampIso?: string
): Promise<DispatchReport> {
  let locationSource: DispatchReport['locationSource'] = 'VILLAGE_LANDMARK';
  let coordinatesOrLandmark = fallbackLandmark;

  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status === 'granted') {
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      locationSource = 'LIVE_GPS';
      coordinatesOrLandmark = `${pos.coords.latitude.toFixed(5)},${pos.coords.longitude.toFixed(5)}`;
    } else {
      const last = await Location.getLastKnownPositionAsync();
      if (last) {
        locationSource = 'CACHED_GPS';
        coordinatesOrLandmark = `${last.coords.latitude.toFixed(5)},${last.coords.longitude.toFixed(5)}`;
      }
    }
  } catch {
    // Retains pre-saved village landmark fallback
  }

  const callResult = await GoldenHourNative.triggerEmergencyCall('108');
  const sosPayload = JSON.stringify({
    app: 'GoldenHourVoice',
    emergency: category,
    loc: coordinatesOrLandmark,
    biteTime: biteTimestampIso ?? null,
    ts: new Date().toISOString(),
  });

  await GoldenHourNative.enqueueEncryptedSmsAndBleRelay(ashaPhone, sosPayload);

  return {
    callAction:
      callResult === 'CALL_STARTED' ? 'DIRECT_CALL_STARTED' : 'FALLBACK_ACTION_DIAL_READY',
    locationSource,
    coordinatesOrLandmark,
    smsQueueStatus: 'QUEUED_WITH_RETRY_AND_BLE_BEACON',
  };
}
