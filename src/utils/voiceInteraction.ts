/**
 * Voice Interaction Utility
 * Handles Google Cloud Speech-to-Text and Text-to-Speech
 */

export interface VoiceConfig {
  gcpApiKey: string;
  language?: string;
  voiceName?: string;
}

export class VoiceInteraction {
  private gcpApiKey: string;
  private language: string;
  private voiceName: string;
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private stream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private mediaSource: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private levelAnimationId: number | null = null;
  private levelCallback: ((level: number) => void) | null = null;

  constructor(config?: Partial<VoiceConfig>) {
    this.gcpApiKey = config?.gcpApiKey || import.meta.env.VITE_GCP_API_KEY || '';
    this.language = config?.language || 'en-US';
    // Using Studio voices - they're more widely available and sound very natural
    // Studio voices work with standard Google Cloud TTS API
    // Options: 'en-US-Studio-O' (female), 'en-US-Studio-M' (male), 'en-US-Wavenet-F' (female)
    this.voiceName = config?.voiceName || 'en-US-Studio-O';

    if (!this.gcpApiKey || this.gcpApiKey === 'your_gcp_api_key_here') {
      throw new Error('GCP API key not found. Please add VITE_GCP_API_KEY to your .env file');
    }
  }

  /**
   * Start recording audio from microphone
   */
  async startRecording(): Promise<void> {
    try {
      // Request microphone access
      this.stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        } 
      });

      // Create MediaRecorder
      const options = { mimeType: 'audio/webm;codecs=opus' };
      this.mediaRecorder = new MediaRecorder(this.stream, options);
      this.audioChunks = [];

      // Collect audio data
      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.audioChunks.push(event.data);
        }
      };

      // Start input level meter
      this.startLevelMeter();

      // Start recording
      this.mediaRecorder.start(100); // Collect data every 100ms
      console.log('Recording started');
    } catch (error) {
      console.error('Error starting recording:', error);
      throw new Error('Failed to access microphone. Please grant microphone permissions.');
    }
  }

  /**
   * Stop recording and return the audio blob
   */
  async stopRecording(): Promise<Blob> {
    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder) {
        reject(new Error('No active recording'));
        return;
      }

      this.mediaRecorder.onstop = () => {
        const audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
        this.audioChunks = [];
        
        // Stop all tracks
        if (this.stream) {
          this.stream.getTracks().forEach(track => track.stop());
          this.stream = null;
        }
        
        // Stop level meter and cleanup audio nodes
        this.stopLevelMeter();
        
        console.log('Recording stopped, blob size:', audioBlob.size);
        resolve(audioBlob);
      };

      this.mediaRecorder.stop();
    });
  }

  /**
   * Check if currently recording
   */
  isRecording(): boolean {
    return this.mediaRecorder?.state === 'recording';
  }

  /**
   * Convert audio blob to base64
   */
  private async blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = (reader.result as string).split(',')[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  /**
   * Convert WebM audio to LINEAR16 PCM format for GCP STT
   */
  private async convertToLinear16(audioBlob: Blob): Promise<string> {
    try {
      // Create an audio context
      const audioContext = new AudioContext({ sampleRate: 16000 });
      
      // Convert blob to array buffer
      const arrayBuffer = await audioBlob.arrayBuffer();
      
      // Decode audio data
      const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
      
      // Get PCM data (single channel, 16kHz)
      const pcmData = audioBuffer.getChannelData(0);
      
      // Convert Float32Array to Int16Array (LINEAR16 format)
      const int16Array = new Int16Array(pcmData.length);
      for (let i = 0; i < pcmData.length; i++) {
        // Clamp to [-1, 1] and convert to 16-bit integer
        const s = Math.max(-1, Math.min(1, pcmData[i]));
        int16Array[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
      }
      
      // Convert to base64
      const uint8Array = new Uint8Array(int16Array.buffer);
      const base64 = btoa(String.fromCharCode(...uint8Array));
      
      await audioContext.close();
      
      return base64;
    } catch (error) {
      console.error('Error converting audio:', error);
      throw new Error('Failed to convert audio format');
    }
  }

  /**
   * Transcribe audio using Google Cloud Speech-to-Text
   */
  async transcribeAudio(audioBlob: Blob): Promise<string> {
    try {
      console.log('Transcribing audio...');
      
      // Convert audio to LINEAR16 format
      const audioContent = await this.convertToLinear16(audioBlob);
      
      const requestBody = {
        config: {
          encoding: 'LINEAR16',
          sampleRateHertz: 16000,
          languageCode: this.language,
          enableAutomaticPunctuation: true,
          model: 'latest_short'
        },
        audio: {
          content: audioContent
        }
      };

      const response = await fetch(
        `https://speech.googleapis.com/v1/speech:recognize?key=${this.gcpApiKey}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(requestBody)
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error('GCP STT Error:', errorText);
        throw new Error(`Speech-to-Text failed: ${response.status}`);
      }

      const data = await response.json();
      
      if (!data.results || data.results.length === 0) {
        throw new Error('No transcription results. Please speak clearly and try again.');
      }

      const transcript = data.results
        .map((result: any) => result.alternatives[0].transcript)
        .join(' ');

      console.log('Transcription:', transcript);
      return transcript;
    } catch (error) {
      console.error('Transcription error:', error);
      throw error;
    }
  }

  /**
   * Convert text to speech using Google Cloud Text-to-Speech
   */
  async textToSpeech(text: string): Promise<HTMLAudioElement> {
    // List of voices to try in order (from best to most compatible)
    const voicesToTry = [
      this.voiceName,                    // User's preferred voice
      'en-US-Studio-O',                  // Studio female (high quality)
      'en-US-Wavenet-F',                 // Wavenet female (widely available)
      'en-US-Standard-C',                // Standard female (always available)
    ];

    let lastError: Error | null = null;

    for (const voiceName of voicesToTry) {
      try {
        console.log(`Trying voice: ${voiceName}`);

        const requestBody = {
          input: { text },
          voice: {
            languageCode: this.language,
            name: voiceName
          },
          audioConfig: {
            audioEncoding: 'MP3',
            speakingRate: 1.05, // Slightly faster = more natural conversation
            pitch: -1.0, // Slightly lower pitch = warmer, more friendly
            volumeGainDb: 0.0
          }
        };

        const response = await fetch(
          `https://texttospeech.googleapis.com/v1/text:synthesize?key=${this.gcpApiKey}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody)
          }
        );

        if (!response.ok) {
          const errorText = await response.text();
          console.warn(`Voice ${voiceName} failed (${response.status}):`, errorText);
          lastError = new Error(`Voice ${voiceName} failed: ${response.status}`);
          continue; // Try next voice
        }

        const data = await response.json();
        
        if (!data.audioContent) {
          console.warn(`No audio content from ${voiceName}`);
          continue; // Try next voice
        }

        // Success! Convert and return
        const audioBlob = this.base64ToBlob(data.audioContent, 'audio/mp3');
        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);

        console.log(`✅ Text-to-speech successful with voice: ${voiceName}`);
        return audio;
      } catch (error) {
        console.warn(`Error with voice ${voiceName}:`, error);
        lastError = error instanceof Error ? error : new Error(String(error));
        // Continue to next voice
      }
    }

    // If all voices failed, throw the last error
    console.error('All voices failed. Last error:', lastError);
    throw lastError || new Error('Text-to-Speech failed with all available voices');
  }

  /**
   * Convert base64 to blob
   */
  private base64ToBlob(base64: string, mimeType: string): Blob {
    const byteCharacters = atob(base64);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    return new Blob([byteArray], { type: mimeType });
  }

  /**
   * Play audio
   */
  async playAudio(audio: HTMLAudioElement): Promise<void> {
    return new Promise((resolve, reject) => {
      audio.onended = () => resolve();
      audio.onerror = (error) => reject(error);
      audio.play().catch(reject);
    });
  }

  /**
   * Stop any playing audio
   */
  stopAudio(audio: HTMLAudioElement) {
    audio.pause();
    audio.currentTime = 0;
  }

  /**
   * Clean up resources
   */
  cleanup() {
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
    this.mediaRecorder = null;
    this.audioChunks = [];
    this.stopLevelMeter();
  }

  /**
   * Provide a callback to receive real-time input level (0..1) while recording
   */
  setLevelCallback(callback: ((level: number) => void) | null) {
    this.levelCallback = callback;
  }

  /**
   * Start analysing mic stream and emit level updates
   */
  private startLevelMeter() {
    try {
      if (!this.stream) return;
      // Create audio context and analyser chain
      this.audioContext = new AudioContext();
      this.mediaSource = this.audioContext.createMediaStreamSource(this.stream);
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.8;
      this.mediaSource.connect(this.analyser);

      const data = new Uint8Array(this.analyser.fftSize);
      const tick = () => {
        if (!this.analyser) return;
        this.analyser.getByteTimeDomainData(data);
        let sumSquares = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128; // -1..1
          sumSquares += v * v;
        }
        const rms = Math.sqrt(sumSquares / data.length); // 0..~1
        const level = Math.max(0, Math.min(1, rms * 1.5));
        if (this.levelCallback) this.levelCallback(level);
        this.levelAnimationId = requestAnimationFrame(tick);
      };
      tick();
    } catch (e) {
      // Non-fatal; simply skip meter if unsupported
      console.warn('Level meter unavailable:', e);
    }
  }

  /**
   * Stop analyser and release audio context
   */
  private stopLevelMeter() {
    if (this.levelAnimationId) {
      cancelAnimationFrame(this.levelAnimationId);
      this.levelAnimationId = null;
    }
    try {
      if (this.mediaSource) {
        this.mediaSource.disconnect();
      }
      if (this.analyser) {
        this.analyser.disconnect();
      }
      if (this.audioContext) {
        this.audioContext.close();
      }
    } catch {}
    this.mediaSource = null;
    this.analyser = null;
    this.audioContext = null;
  }
}


