import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Speech from 'expo-speech';
import { classifyEmergencyUtterance, SupportedLang } from './src/engine/IntentClassifier';
import { ClinicalDecisionEngine, SpokenDirective } from './src/engine/ClinicalDecisionEngine';
import { WisprStreamService } from './src/services/WisprStreamService';
import { DispatchReport, triggerEmergencyDispatch } from './src/services/EmergencyOrchestrator';

export default function App() {
  const [sosActive, setSosActive] = useState(false);
  const [showUndoBanner, setShowUndoBanner] = useState(false);
  const [lang, setLang] = useState<SupportedLang>('te');
  const [modeLabel, setModeLabel] = useState('READY');
  const [directive, setDirective] = useState<SpokenDirective | null>(null);
  const [dispatch, setDispatch] = useState<DispatchReport | null>(null);

  const engineRef = useRef(new ClinicalDecisionEngine());
  const streamRef = useRef(new WisprStreamService());
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const speakDirective = (next: SpokenDirective) => {
    setDirective(next);
    Speech.stop();
    Speech.speak(next.text, {
      language: lang === 'te' ? 'te-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN',
      rate: next.speechRate,
    });
  };

  const activateEmergency = async () => {
    setSosActive(true);
    setShowUndoBanner(true);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    undoTimerRef.current = setTimeout(() => setShowUndoBanner(false), 2000);

    const initial = engineRef.current.resolveDirective({
      category: 'UNKNOWN',
      language: lang,
      confidence: 0.5,
      triggersDispatch: false,
    });
    speakDirective(initial);

    await streamRef.current.startSession(
      async (pkt) => {
        setModeLabel(`${pkt.source} (${pkt.latencyMs}ms)`);
        const classified = classifyEmergencyUtterance(
          pkt.text,
          pkt.confidence,
          pkt.detectedLanguage
        );
        const next = engineRef.current.resolveDirective(classified);
        speakDirective(next);

        if (classified.triggersDispatch && !dispatch) {
          const rep = await triggerEmergencyDispatch(
            classified.category,
            '+919000000000',
            'Palamaner PHC Road Water Tank',
            next.biteTimestampIso
          );
          setDispatch(rep);
        }
      },
      (switchMs) => setModeLabel(`OFFLINE WHISPER INT8 (${switchMs}ms)`)
    );
  };

  const cancelEmergency = () => {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    Speech.stop();
    streamRef.current.stop();
    setSosActive(false);
    setShowUndoBanner(false);
    setDirective(null);
    setDispatch(null);
    setModeLabel('READY');
  };

  const simulateVoiceInput = async (sampleText: string, confidence: number) => {
    const classified = classifyEmergencyUtterance(sampleText, confidence, lang);
    const next = engineRef.current.resolveDirective(classified);
    speakDirective(next);
    if (classified.triggersDispatch) {
      const rep = await triggerEmergencyDispatch(
        classified.category,
        '+919000000000',
        'Palamaner PHC Road Water Tank',
        next.biteTimestampIso
      );
      setDispatch(rep);
    }
  };

  useEffect(() => () => streamRef.current.stop(), []);

  return (
    <SafeAreaView style={styles.root}>
      {showUndoBanner && (
        <View style={styles.undoBar}>
          <Text style={styles.undoText}>Emergency Active — Accidental tap?</Text>
          <Pressable onPress={cancelEmergency} style={styles.undoBtn}>
            <Text style={styles.undoBtnText}>UNDO (2s)</Text>
          </Pressable>
        </View>
      )}

      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>GoldenHourVoice</Text>
        <Text style={styles.subtitle}>Status: {modeLabel}</Text>

        <View style={styles.langRow}>
          {(['te', 'hi', 'en'] as SupportedLang[]).map((code) => (
            <Pressable
              key={code}
              onPress={() => setLang(code)}
              style={[styles.langChip, lang === code && styles.langChipActive]}
            >
              <Text style={styles.langText}>{code.toUpperCase()}</Text>
            </Pressable>
          ))}
        </View>

        {!sosActive ? (
          <Pressable onPress={activateEmergency} style={styles.sosButton}>
            <Text style={styles.sosLabel}>TAP FOR EMERGENCY</Text>
            <Text style={styles.sosSub}>Hands-Free Voice Triage + 108 Dispatch</Text>
          </Pressable>
        ) : (
          <View style={styles.panel}>
            <Text style={styles.nodeBadge}>{directive?.nodeId}</Text>
            <Text style={styles.directiveText}>{directive?.text}</Text>
            {directive?.cprBpm && (
              <Text style={styles.cprBanner}>CPR Cadence: {directive.cprBpm} BPM</Text>
            )}

            <View style={styles.simGroup}>
              <Pressable
                style={styles.simBtn}
                onPress={() => simulateVoiceInput('Ayya paamu kuttindi emi cheyali', 0.96)}
              >
                <Text style={styles.simBtnText}>Test: Snakebite (Code-Switched)</Text>
              </Pressable>
              <Pressable
                style={styles.simBtn}
                onPress={() => simulateVoiceInput('He is panicking and moving his leg', 0.94)}
              >
                <Text style={styles.simBtnText}>Test: Victim Moving Leg</Text>
              </Pressable>
              <Pressable
                style={styles.simBtn}
                onPress={() => simulateVoiceInput('Collapsed not breathing heart attack', 0.95)}
              >
                <Text style={styles.simBtnText}>Test: Cardiac Arrest (110 BPM)</Text>
              </Pressable>
              <Pressable
                style={styles.simBtn}
                onPress={() => simulateVoiceInput('...tractor noise...', 0.58)}
              >
                <Text style={styles.simBtnText}>Test: Low Confidence (less than 0.75 Failsafe)</Text>
              </Pressable>
            </View>

            {dispatch && (
              <View style={styles.dispatchBox}>
                <Text style={styles.dispatchTitle}>Step 4 Dispatch Executed</Text>
                <Text style={styles.dispatchLine}>Call: {dispatch.callAction}</Text>
                <Text style={styles.dispatchLine}>
                  Location ({dispatch.locationSource}): {dispatch.coordinatesOrLandmark}
                </Text>
                <Text style={styles.dispatchLine}>ASHA / BLE: {dispatch.smsQueueStatus}</Text>
              </View>
            )}

            <Pressable onPress={cancelEmergency} style={styles.endBtn}>
              <Text style={styles.endBtnText}>End Emergency Session</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B0F17' },
  container: { padding: 20, gap: 16 },
  undoBar: {
    backgroundColor: '#F59E0B',
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  undoText: { color: '#111827', fontWeight: '700' },
  undoBtn: { backgroundColor: '#111827', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 6 },
  undoBtnText: { color: '#FFFFFF', fontWeight: '700' },
  title: { color: '#F9FAFB', fontSize: 26, fontWeight: '800' },
  subtitle: { color: '#9CA3AF', fontSize: 13 },
  langRow: { flexDirection: 'row', gap: 10 },
  langChip: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8, backgroundColor: '#1F2937' },
  langChipActive: { backgroundColor: '#DC2626' },
  langText: { color: '#FFFFFF', fontWeight: '700' },
  sosButton: {
    height: 240,
    borderRadius: 120,
    backgroundColor: '#DC2626',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },
  sosLabel: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  sosSub: { color: '#FEE2E2', fontSize: 13, marginTop: 6 },
  panel: { backgroundColor: '#111827', borderRadius: 14, padding: 16, gap: 12 },
  nodeBadge: { color: '#F87171', fontSize: 12, fontWeight: '700' },
  directiveText: { color: '#F9FAFB', fontSize: 18, lineHeight: 26, fontWeight: '600' },
  cprBanner: { color: '#34D399', fontWeight: '800', fontSize: 15 },
  simGroup: { gap: 8, marginTop: 8 },
  simBtn: { backgroundColor: '#1F2937', padding: 12, borderRadius: 8 },
  simBtnText: { color: '#E5E7EB', fontWeight: '600' },
  dispatchBox: { backgroundColor: '#064E3B', padding: 12, borderRadius: 8, gap: 4 },
  dispatchTitle: { color: '#A7F3D0', fontWeight: '800' },
  dispatchLine: { color: '#ECFDF5', fontSize: 12 },
  endBtn: { backgroundColor: '#374151', padding: 12, borderRadius: 8, alignItems: 'center' },
  endBtnText: { color: '#FFFFFF', fontWeight: '700' },
});
