# GoldenHourVoice

Offline-first Android emergency medical triage voice assistant for rural communities (**Scaler × Wispr Flow Hackathon**).

## Overview

**GoldenHourVoice** supports farmers, field laborers, elderly adults, and bystanders in remote areas (such as Andhra Pradesh, Telangana, and North India) far from Primary Health Centres (PHCs) and reliable cellular coverage. It combines single-tap voice activation, multilingual and code-switched speech support (**Telugu, Hindi, Tamil, Kannada**, plus regional English/Hinglish/Telugu-English phrases), zero-hallucination clinical scripts, and resilient offline/dispatch fallbacks.

## Key Features

- **State 0 Instant Activation & 2s Undo Banner:** Single-tap emergency launch immediately opens the active voice loop and begins guidance while displaying a non-blocking 2-second undo banner.
- **Multilingual & Code-Switched Voice Pipeline:** Streams `16kHz`, `16-bit mono PCM` audio via Wispr Flow real-time WebSocket/REST integration (`src/services/WisprStreamService.ts`) with WebRTC noise suppression, acoustic echo cancellation, and voice activity detection (`modules/goldenhour-native/android/src/main/java/expo/modules/goldenhour/WebRtcAudioPipeline.kt`).
- **Zero-Hallucination Clinical Protocols (`src/protocols/clinical_protocols.json`):** Intent classification maps utterances to structured emergency categories (`SNAKEBITE`, `CARDIAC_ARREST`, `CHOKING`), while spoken guidance is locked to immutable JSON scripts derived from WHO, ICMR, and Red Cross standards:
  - **Snakebite:** Immobilize limb below heart level, keep calm and still, log bite time; explicitly advises against cutting the wound, applying tight tourniquets, or sucking venom.
  - **Cardiac Arrest:** Age-specific guidance and `110 BPM` cadence targets for adult/child chest compressions vs. infant (`<1 yr`) two-finger compressions.
  - **Choking:** Age-specific back blows, abdominal/chest thrusts, and unconscious escalation with visible-only airway removal (no blind finger sweeps).
- **Failsafes, Offline Fallback & Multi-Layer Dispatch:**
  - Low-confidence STT (`<0.75`) switches to slow safety repetition and binary **Yes/No** confirmation.
  - Network drops switch to local `Whisper.cpp` INT8 fallback (`modules/goldenhour-native/android/src/main/java/expo/modules/goldenhour/WhisperLocalFallback.kt`) in under `500ms` without dropping the session.
  - Step 4 dispatch (`src/services/EmergencyOrchestrator.ts` & `EmergencyDispatchWorker.kt`) handles `108` calling (`ACTION_CALL` with `ACTION_DIAL` fallback), GPS/cached location/village landmark fallback, queued ASHA SMS retries, Bluetooth LE beacon broadcast, and 24-hour retention scheduling.

## Repository Structure

```text
├── App.tsx
├── app.json
├── package.json
├── .env.example
├── .gitignore
├── Dockerfile.test
├── docker-compose.yml
├── src/
│   ├── protocols/clinical_protocols.json
│   ├── engine/IntentClassifier.ts
│   ├── engine/ClinicalDecisionEngine.ts
│   ├── services/WisprStreamService.ts
│   ├── services/EmergencyOrchestrator.ts
│   └── native/GoldenHourNative.ts
├── modules/goldenhour-native/
│   ├── expo-module.config.json
│   └── android/src/main/java/expo/modules/goldenhour/
│       ├── GoldenHourNativeModule.kt
│       ├── WebRtcAudioPipeline.kt
│       ├── WhisperLocalFallback.kt
│       └── EmergencyDispatchWorker.kt
└── __tests__/triage_pipeline.test.ts
