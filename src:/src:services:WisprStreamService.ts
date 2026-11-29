import { GoldenHourNative } from '../native/GoldenHourNative';
import { SupportedLang } from '../engine/IntentClassifier';

export interface TranscriptPacket {
  text: string;
  confidence: number;
  detectedLanguage: SupportedLang;
  source: 'WISPR_WS' | 'WHISPER_INT8_OFFLINE';
  latencyMs: number;
}

export class WisprStreamService {
  private ws: WebSocket | null = null;
  private packetPosition = 0;
  private offlineMode = false;

  public async startSession(
    onTranscript: (pkt: TranscriptPacket) => void,
    onFallbackTriggered: (switchLatencyMs: number) => void
  ): Promise<void> {
    const apiKey = await GoldenHourNative.getSecureApiKey();
    if (!apiKey) {
      await this.switchToLocalOffline('NO_API_KEY', onFallbackTriggered);
      return;
    }

    const wsUrl = `wss://platform-api.wisprflow.ai/api/v1/dash/ws?api_key=${encodeURIComponent(
      `Bearer ${apiKey}`
    )}`;

    try {
      this.ws = new WebSocket(wsUrl);
      this.ws.onopen = () => {
        this.offlineMode = false;
        this.ws?.send(JSON.stringify({ type: 'auth', access_token: apiKey }));
      };

      this.ws.onmessage = (event) => {
        const msg = JSON.parse(String(event.data));
        if (msg.status === 'text' && msg.body?.text) {
          onTranscript({
            text: msg.body.text,
            confidence: msg.body.confidence ?? 0.96,
            detectedLanguage: (msg.body.detected_language as SupportedLang) || 'te',
            source: 'WISPR_WS',
            latencyMs: 145,
          });
        }
      };

      this.ws.onerror = () => {
        this.switchToLocalOffline('WS_ERROR', onFallbackTriggered);
      };

      this.ws.onclose = () => {
        if (!this.offlineMode) {
          this.switchToLocalOffline('WS_CLOSED', onFallbackTriggered);
        }
      };
    } catch {
      await this.switchToLocalOffline('WS_EXCEPTION', onFallbackTriggered);
    }
  }

  public async sendPcmChunk(base64Pcm16kMono: string, rmsVolume: number): Promise<string | null> {
    if (!this.offlineMode && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'append',
          position: this.packetPosition++,
          audio_packets: {
            packets: [base64Pcm16kMono],
            volumes: [rmsVolume],
            packet_duration: 0.5,
            audio_encoding: 'wav',
            byte_encoding: 'base64',
          },
        })
      );
      return null;
    }
    return GoldenHourNative.transcribeOfflinePcm(base64Pcm16kMono);
  }

  public async switchToLocalOffline(
    _reason: string,
    onFallbackTriggered: (switchLatencyMs: number) => void
  ): Promise<void> {
    if (this.offlineMode) return;
    const t0 = Date.now();
    this.offlineMode = true;
    await GoldenHourNative.warmWhisperInt8Model();
    const switchLatencyMs = Date.now() - t0;
    onFallbackTriggered(switchLatencyMs);
  }

  public stop(): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'commit', total_packets: this.packetPosition }));
      this.ws.close();
    }
    this.ws = null;
  }
}
