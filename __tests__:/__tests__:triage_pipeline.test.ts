import { classifyEmergencyUtterance } from '../src/engine/IntentClassifier';
import { ClinicalDecisionEngine } from '../src/engine/ClinicalDecisionEngine';
import { WisprStreamService } from '../src/services/WisprStreamService';

describe('GoldenHourVoice Clinical Guardrails & Offline SLA', () => {
  test('classifies Telugu-English snakebite and locks WHO/ICMR script', () => {
    const engine = new ClinicalDecisionEngine();
    const intent = classifyEmergencyUtterance('Ayya paamu kuttindi emi cheyali', 0.96, 'te');
    expect(intent.category).toBe('SNAKEBITE');

    const directive = engine.resolveDirective(intent);
    expect(directive.nodeId).toBe('SB_01_IMMOBILIZE');
    expect(directive.text).toContain('గట్టిగా గుడ్డ కట్టవద్దు');
    expect(directive.biteTimestampIso).toBeDefined();
  });

  test('triggers <0.75 STT binary failsafe on noisy audio', () => {
    const engine = new ClinicalDecisionEngine();
    const intent = classifyEmergencyUtterance('garbled tractor noise', 0.52, 'en');
    const directive = engine.resolveDirective(intent);
    expect(directive.isFailsafe).toBe(true);
    expect(directive.text).toContain('Say Yes or No');
  });

  test('switches to offline Whisper.cpp fallback in <500ms without API keys', async () => {
    const stream = new WisprStreamService();
    let switchMs = 9999;
    await stream.startSession(
      () => {},
      (ms) => {
        switchMs = ms;
      }
    );
    expect(switchMs).toBeLessThan(500);
  });
});
