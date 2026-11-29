import protocolsData from '../protocols/clinical_protocols.json';
import { ClassificationResult, SupportedLang } from './IntentClassifier';

export interface SpokenDirective {
  nodeId: string;
  text: string;
  speechRate: number;
  cprBpm?: number;
  isFailsafe: boolean;
  biteTimestampIso?: string;
}

export class ClinicalDecisionEngine {
  private biteTimestampIso?: string;

  public resolveDirective(classification: ClassificationResult): SpokenDirective {
    const langKey = this.mapSpeechKey(classification.language);

    if (classification.confidence < 0.75 || classification.category === 'UNKNOWN') {
      const failsafe = protocolsData.failsafe_low_confidence;
      return {
        nodeId: failsafe.node_id,
        text: failsafe[langKey],
        speechRate: failsafe.speech_rate,
        isFailsafe: true,
      };
    }

    const protocol = protocolsData.protocols[classification.category];
    const nodeId = classification.subNode || protocol.initial_node;
    const node = (protocol.nodes as Record<string, any>)[nodeId];

    if (classification.category === 'SNAKEBITE' && !this.biteTimestampIso) {
      this.biteTimestampIso = new Date().toISOString();
    }

    return {
      nodeId,
      text: node[langKey],
      speechRate: 0.92,
      cprBpm: node.cpr_bpm,
      isFailsafe: false,
      biteTimestampIso: this.biteTimestampIso,
    };
  }

  private mapSpeechKey(lang: SupportedLang): 'spoken_en' | 'spoken_te' | 'spoken_hi' {
    if (lang === 'te') return 'spoken_te';
    if (lang === 'hi') return 'spoken_hi';
    return 'spoken_en';
  }
}
