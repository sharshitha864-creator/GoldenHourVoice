export type EmergencyCategory = 'SNAKEBITE' | 'CARDIAC_ARREST' | 'CHOKING' | 'UNKNOWN';
export type SupportedLang = 'en' | 'te' | 'hi' | 'ta' | 'kn';

export interface ClassificationResult {
  category: EmergencyCategory;
  subNode?: string;
  language: SupportedLang;
  confidence: number;
  triggersDispatch: boolean;
}

const CODE_SWITCH_PATTERNS: Array<{
  category: EmergencyCategory;
  subNode?: string;
  regex: RegExp;
  triggersDispatch: boolean;
}> = [
  {
    category: 'SNAKEBITE',
    subNode: 'SB_02_LOG_TIME',
    regex: /(moving|walking|panicking|leg|kaduluthunnadu|nadusthunnadu|chal raha)/i,
    triggersDispatch: true,
  },
  {
    category: 'SNAKEBITE',
    subNode: 'SB_01_IMMOBILIZE',
    regex: /(snake|paamu|pamu|saamp|saap|pambu|haavu|kuttindi|kaat)/i,
    triggersDispatch: true,
  },
  {
    category: 'CARDIAC_ARREST',
    subNode: 'CA_03_INFANT_CPR',
    regex: /(infant|baby|newborn|papa|chinna pilladu|baccha).*(not breathing|unconscious|heart|cpr)/i,
    triggersDispatch: true,
  },
  {
    category: 'CARDIAC_ARREST',
    subNode: 'CA_02_ADULT_CHILD_CPR',
    regex: /(cardiac|heart attack|collapsed|not breathing|no pulse|chest pain|gunde|dil|swasa)/i,
    triggersDispatch: true,
  },
  {
    category: 'CHOKING',
    subNode: 'CH_04_UNCONSCIOUS',
    regex: /(chok|swallow|stuck|gonthu|gala).*(unconscious|passed out|fainted|collapsed)/i,
    triggersDispatch: true,
  },
  {
    category: 'CHOKING',
    subNode: 'CH_03_CONSCIOUS_INFANT',
    regex: /(infant|baby|papa|baccha).*(chok|swallow|stuck|coin|milk)/i,
    triggersDispatch: true,
  },
  {
    category: 'CHOKING',
    subNode: 'CH_02_CONSCIOUS_ADULT_CHILD',
    regex: /(chok|swallow|food stuck|cannot breathe|gonthu|gala)/i,
    triggersDispatch: true,
  },
];

export function classifyEmergencyUtterance(
  transcript: string,
  sttConfidence: number,
  detectedLang: SupportedLang = 'te'
): ClassificationResult {
  if (sttConfidence < 0.75) {
    return {
      category: 'UNKNOWN',
      language: detectedLang,
      confidence: sttConfidence,
      triggersDispatch: false,
    };
  }

  for (const rule of CODE_SWITCH_PATTERNS) {
    if (rule.regex.test(transcript)) {
      return {
        category: rule.category,
        subNode: rule.subNode,
        language: detectedLang,
        confidence: sttConfidence,
        triggersDispatch: rule.triggersDispatch,
      };
    }
  }

  return {
    category: 'UNKNOWN',
    language: detectedLang,
    confidence: sttConfidence,
    triggersDispatch: false,
  };
}
