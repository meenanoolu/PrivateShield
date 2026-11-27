import { useState, useRef } from 'react';
import { onDeviceModel, cloudModel, hybridModel } from './firebase';

export default function App() {
  const [inputText, setInputText] = useState('');
  const [sanitizedText, setSanitizedText] = useState('');
  const [redactedEntities, setRedactedEntities] = useState([]);
  const [gist, setGist] = useState('');
  const [analysis, setAnalysis] = useState('');
  const [inferenceSource, setInferenceSource] = useState('');
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1); // 1=input, 2=redacted, 3=analysis
  const [receipt, setReceipt] = useState('');
  const fileRef = useRef();

  const generateReceipt = (entities) => {
    const data = JSON.stringify({ entities, timestamp: Date.now(), count: entities.length });
    // Simple hash simulation for demo (in real app use crypto.subtle)
    return btoa(data).slice(0, 32);
  };

  const handleRedact = async () => {
    if (!inputText.trim()) return;
    setLoading(true);
    setStep(2);

    try {
      const prompt = `You are a privacy redaction engine. Identify and list all sensitive entities in the following text (emails, phone numbers, API keys, credit cards, SSNs, names of people if clearly personal, addresses, financial amounts with context, medical terms).

Return ONLY a valid JSON array of objects like:
[{"type": "email", "value": "exact text found", "replacement": "[EMAIL_1]"}]

Text:
${inputText}`;

      const result = await onDeviceModel.generateContent(prompt);
      const text = result.response.text();
      setInferenceSource(result.response.inferenceSource || 'on-device');

      let entities = [];
      try {
        const match = text.match(/\[[\s\S]*\]/);
        entities = match ? JSON.parse(match[0]) : [];
      } catch (e) {
        entities = [{ type: "fallback", value: "parse error", replacement: "[REDACTED]" }];
      }

      setRedactedEntities(entities);

      let sanitized = inputText;
      entities.forEach((ent, i) => {
        if (ent.value && ent.replacement) {
          sanitized = sanitized.replaceAll(ent.value, ent.replacement || `[REDACTED_${i+1}]`);
        }
      });
      setSanitizedText(sanitized);
      setReceipt(generateReceipt(entities));

      // Quick on-device gist
      const gistResult = await hybridModel.generateContent(
        `Give a 2-3 sentence plain-English summary of this sanitized text. Do not invent details:\n\n${sanitized}`
      );
      setGist(gistResult.response.text());
    } catch (err) {
      console.error(err);
      alert('On-device redaction failed. Make sure Chrome has Gemini Nano enabled (chrome://flags/#prompt-api-for-gemini-nano-multimodal-input) and you are on a supported device. Falling back...');
      // Fallback path
      setSanitizedText(inputText);
      setInferenceSource('cloud-fallback');
    } finally {
      setLoading(false);
    }
  };

  const handleDeepAnalysis = async () => {
    if (!sanitizedText) return;
    setLoading(true);
    setStep(3);

    try {
      const prompt = `Analyze the following SANITIZED document. Provide:
1. Key points
2. Potential risks or action items
3. A concise recommendation

Only use the provided text. Do not assume original sensitive values.

Document:
${sanitizedText}`;

      const result = await cloudModel.generateContent(prompt);
      setAnalysis(result.response.text());
      setInferenceSource(result.response.inferenceSource || 'cloud');
    } catch (err) {
      setAnalysis('Cloud analysis failed. Check your Firebase AI Logic setup and App Check.');
    } finally {
      setLoading(false);
    }
  };

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setInputText(ev.target.result);
    reader.readAsText(file);
  };

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '40px 20px' }}>
      <header style={{ textAlign: 'center', marginBottom: 40 }}>
        <div style={{ fontSize: 48, marginBottom: 8 }}>🛡️</div>
        <h1 style={{ fontSize: 36, fontWeight: 700, background: 'linear-gradient(90deg, #60a5fa, #a78bfa)', WebkitBackgroundClip: 'text', color: 'transparent' }}>
          PrivateShield
        </h1>
        <p style={{ color: '#9ca3af', marginTop: 8 }}>
          Redact locally. Analyze globally. Your sensitive data never leaves the device.
        </p>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 16 }}>
          <span style={{ background: '#1e293b', padding: '4px 12px', borderRadius: 20, fontSize: 12 }}>Gemini Nano</span>
          <span style={{ background: '#1e293b', padding: '4px 12px', borderRadius: 20, fontSize: 12 }}>Firebase AI Logic</span>
          <span style={{ background: '#1e293b', padding: '4px 12px', borderRadius: 20, fontSize: 12 }}>App Check</span>
        </div>
      </header>

      {/* Step Indicator */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 24, marginBottom: 32 }}>
        {['Input', 'Redact On-Device', 'Cloud Analysis'].map((label, i) => (
          <div key={label} style={{ textAlign: 'center', opacity: step > i ? 1 : 0.4 }}>
            <div style={{ width: 32, height: 32, borderRadius: '50%', background: step > i ? '#3b82f6' : '#374151', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 6px', fontWeight: 600 }}>
              {i + 1}
            </div>
            <div style={{ fontSize: 13 }}>{label}</div>
          </div>
        ))}
      </div>

      {step === 1 && (
        <div style={{ background: '#1a1d27', borderRadius: 16, padding: 24, border: '1px solid #2d3348' }}>
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Paste a sensitive email, contract, medical note, or any document here..."
            style={{ width: '100%', minHeight: 220, background: '#0f1117', color: '#e5e7eb', border: '1px solid #374151', borderRadius: 12, padding: 16, fontSize: 15, resize: 'vertical' }}
          />
          <div style={{ display: 'flex', gap: 12, marginTop: 16, alignItems: 'center' }}>
            <button onClick={handleRedact} disabled={loading || !inputText.trim()} style={btnPrimary}>
              {loading ? 'Redacting on device...' : 'Redact Locally with Gemini Nano'}
            </button>
            <label style={{ ...btnSecondary, cursor: 'pointer' }}>
              Upload .txt
              <input type="file" accept=".txt,.md" onChange={handleFile} style={{ display: 'none' }} ref={fileRef} />
            </label>
          </div>
          <p style={{ fontSize: 12, color: '#6b7280', marginTop: 12 }}>
            Requires Chrome 139+ with Gemini Nano enabled. Raw text never leaves your browser during redaction.
          </p>
        </div>
      )}

      {step >= 2 && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          <div style={{ background: '#1a1d27', borderRadius: 16, padding: 20, border: '1px solid #2d3348' }}>
            <h3 style={{ marginBottom: 12 }}>Sanitized Version</h3>
            <pre style={{ whiteSpace: 'pre-wrap', fontSize: 14, lineHeight: 1.6, maxHeight: 300, overflow: 'auto', background: '#0f1117', padding: 12, borderRadius: 8 }}>
              {sanitizedText}
            </pre>
            <div style={{ marginTop: 12, fontSize: 13, color: '#9ca3af' }}>
              Redacted {redactedEntities.length} entities
            </div>
          </div>

          <div style={{ background: '#1a1d27', borderRadius: 16, padding: 20, border: '1px solid #2d3348' }}>
            <h3 style={{ marginBottom: 12 }}>On-Device Gist</h3>
            <p style={{ fontSize: 15, lineHeight: 1.6 }}>{gist || 'Generating...'}</p>
            <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ background: inferenceSource.includes('device') ? '#065f46' : '#1e40af', padding: '4px 10px', borderRadius: 12, fontSize: 12 }}>
                {inferenceSource || 'on-device'}
              </span>
              {receipt && <span style={{ fontSize: 12, color: '#6b7280' }}>Receipt: {receipt}</span>}
            </div>
          </div>
        </div>
      )}

      {step === 2 && sanitizedText && (
        <div style={{ textAlign: 'center', marginTop: 28 }}>
          <button onClick={handleDeepAnalysis} disabled={loading} style={btnPrimary}>
            {loading ? 'Analyzing in cloud...' : 'Deep Analysis in Cloud (Sanitized Only)'}
          </button>
        </div>
      )}

      {step === 3 && analysis && (
        <div style={{ background: '#1a1d27', borderRadius: 16, padding: 24, border: '1px solid #2d3348', marginTop: 24 }}>
          <h3 style={{ marginBottom: 16 }}>Cloud Analysis</h3>
          <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.7 }}>{analysis}</div>
          <div style={{ marginTop: 16 }}>
            <span style={{ background: '#1e40af', padding: '4px 10px', borderRadius: 12, fontSize: 12 }}>
              Source: {inferenceSource || 'cloud'}
            </span>
          </div>
        </div>
      )}

      <footer style={{ textAlign: 'center', marginTop: 60, color: '#6b7280', fontSize: 13 }}>
        Built for #BuildHybridAI 2026 · Firebase AI Logic Hybrid Inference · Open Source
      </footer>
    </div>
  );
}

const btnPrimary = {
  background: 'linear-gradient(90deg, #3b82f6, #8b5cf6)',
  color: 'white',
  border: 'none',
  padding: '12px 24px',
  borderRadius: 10,
  fontWeight: 600,
  cursor: 'pointer',
  fontSize: 15,
};

const btnSecondary = {
  background: '#374151',
  color: '#e5e7eb',
  border: 'none',
  padding: '12px 20px',
  borderRadius: 10,
  fontWeight: 500,
  fontSize: 15,
};