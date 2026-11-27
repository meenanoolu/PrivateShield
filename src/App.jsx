import { useState, useRef, useEffect } from 'react';
import { onDeviceModel, cloudModel, hybridModel } from './firebase';

export default function App() {
  const [inputText, setInputText] = useState('');
  const [sanitizedText, setSanitizedText] = useState('');
  const [redactedEntities, setRedactedEntities] = useState([]);
  const [gist, setGist] = useState('');
  const [analysis, setAnalysis] = useState('');
  const [inferenceSource, setInferenceSource] = useState('');
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);
  const [receipt, setReceipt] = useState('');
  const [latency, setLatency] = useState(null);
  const [nanoStatus, setNanoStatus] = useState('checking...');
  const [history, setHistory] = useState([]);
  const fileRef = useRef();

  useEffect(() => {
    async function checkNano() {
      try {
        if (typeof window !== 'undefined' && window.LanguageModel) {
          const availability = await window.LanguageModel.availability();
          setNanoStatus(availability === 'available' ? 'available' : availability || 'unavailable');
        } else {
          setNanoStatus('not supported (use Chrome 139+)');
        }
      } catch (e) {
        setNanoStatus('unavailable');
      }
    }
    checkNano();

    const saved = localStorage.getItem('privateshield-history');
    if (saved) setHistory(JSON.parse(saved));
  }, []);

  const saveToHistory = (entry) => {
    const newHist = [entry, ...history].slice(0, 10);
    setHistory(newHist);
    localStorage.setItem('privateshield-history', JSON.stringify(newHist));
  };

  const generateReceipt = (entities) => {
    const data = JSON.stringify({ entities, timestamp: Date.now(), count: entities.length });
    return btoa(data).slice(0, 28);
  };

  const handleRedact = async () => {
    if (!inputText.trim()) return;
    setLoading(true);
    setStep(2);
    const start = performance.now();

    try {
      const prompt = `You are a precise privacy redaction engine. Extract all sensitive entities from the text.

Return ONLY valid JSON array:
[{"type":"email|phone|apikey|ssn|name|address|financial|medical|other","value":"exact text","replacement":"[TYPE_N]"}]

Text:
${inputText}`;

      const result = await onDeviceModel.generateContent(prompt);
      const text = result.response.text();
      const source = result.response.inferenceSource || 'on-device';
      setInferenceSource(source);

      let entities = [];
      try {
        const match = text.match(/\[[\s\S]*\]/);
        entities = match ? JSON.parse(match[0]) : [];
      } catch (e) {
        entities = [];
      }

      setRedactedEntities(entities);

      let sanitized = inputText;
      entities.forEach((ent, i) => {
        if (ent.value) {
          const repl = ent.replacement || `[REDACTED_${i+1}]`;
          sanitized = sanitized.split(ent.value).join(repl);
        }
      });
      setSanitizedText(sanitized);
      const rec = generateReceipt(entities);
      setReceipt(rec);

      const gistResult = await hybridModel.generateContent(
        `Summarize in 2-3 plain English sentences. Do not invent facts:\n\n${sanitized}`
      );
      setGist(gistResult.response.text());

      const elapsed = Math.round(performance.now() - start);
      setLatency(elapsed);

      saveToHistory({
        id: Date.now(),
        preview: inputText.slice(0, 80) + (inputText.length > 80 ? '...' : ''),
        entities: entities.length,
        source,
        time: new Date().toLocaleString()
      });
    } catch (err) {
      console.error(err);
      setInferenceSource('error');
      alert('On-device failed. Enable Gemini Nano in chrome://flags and retry, or use a supported Chrome desktop.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeepAnalysis = async () => {
    if (!sanitizedText) return;
    setLoading(true);
    setStep(3);
    const start = performance.now();

    try {
      const prompt = `Analyze this SANITIZED document only. Provide:
1. Key points (bullet list)
2. Risks or action items
3. Short recommendation

Document:
${sanitizedText}`;

      const result = await cloudModel.generateContent(prompt);
      setAnalysis(result.response.text());
      setInferenceSource(result.response.inferenceSource || 'cloud');
      setLatency(Math.round(performance.now() - start));
    } catch (err) {
      setAnalysis('Cloud analysis failed. Check Firebase AI Logic + App Check.');
    } finally {
      setLoading(false);
    }
  };

  const loadSample = (type) => {
    const samples = {
      email: `Hi Sarah,\n\nPlease process the payment of $4,250 to account 1234-5678-9012 for the project. My SSN is 123-45-6789 and you can reach me at sarah.chen@company.com or +1-555-0123.\n\nThanks,\nJohn`,
      contract: `This Agreement is between Alice Johnson (alice@startup.io) and Beta Corp. Payment of $15,000 is due by December 15. Contact: 555-0199. Address: 123 Main St, San Francisco, CA.`,
      medical: `Patient John Doe (DOB 1985-03-15) reports chest pain. Medications: Lisinopril 10mg. Contact: jane.doe@email.com. Insurance ID: INS-998877.`
    };
    setInputText(samples[type] || samples.email);
  };

  return (
    <div style={{ maxWidth: 980, margin: '0 auto', padding: '32px 20px' }}>
      <header style={{ textAlign: 'center', marginBottom: 32 }}>
        <div style={{ fontSize: 44, marginBottom: 6 }}>🛡️</div>
        <h1 style={{ fontSize: 34, fontWeight: 700, background: 'linear-gradient(90deg, #60a5fa, #a78bfa)', WebkitBackgroundClip: 'text', color: 'transparent' }}>
          PrivateShield
        </h1>
        <p style={{ color: '#9ca3af', marginTop: 6, fontSize: 15 }}>
          Redact on-device with Gemini Nano. Analyze only the sanitized version in the cloud.
        </p>
        <div style={{ marginTop: 12, fontSize: 13, color: nanoStatus === 'available' ? '#34d399' : '#fbbf24' }}>
          Gemini Nano: {nanoStatus}
        </div>
      </header>

      <div style={{ display: 'flex', justifyContent: 'center', gap: 20, marginBottom: 28 }}>
        {['1. Input', '2. Redact On-Device', '3. Cloud Analysis'].map((label, i) => (
          <div key={label} style={{ opacity: step > i ? 1 : 0.45, textAlign: 'center' }}>
            <div style={{ width: 28, height: 28, borderRadius: '50%', background: step > i ? '#3b82f6' : '#374151', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
              {i + 1}
            </div>
            <div style={{ fontSize: 12 }}>{label}</div>
          </div>
        ))}
      </div>

      {step === 1 && (
        <div style={{ background: '#1a1d27', borderRadius: 16, padding: 22, border: '1px solid #2d3348' }}>
          <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
            <button onClick={() => loadSample('email')} style={smallBtn}>Sample Email</button>
            <button onClick={() => loadSample('contract')} style={smallBtn}>Sample Contract</button>
            <button onClick={() => loadSample('medical')} style={smallBtn}>Sample Medical</button>
          </div>
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Paste sensitive text here (email, contract, notes, etc.)..."
            style={{ width: '100%', minHeight: 200, background: '#0f1117', color: '#e5e7eb', border: '1px solid #374151', borderRadius: 12, padding: 14, fontSize: 15, resize: 'vertical' }}
          />
          <div style={{ display: 'flex', gap: 12, marginTop: 14, alignItems: 'center' }}>
            <button onClick={handleRedact} disabled={loading || !inputText.trim()} style={btnPrimary}>
              {loading ? 'Redacting on device...' : 'Redact Locally'}
            </button>
            <label style={{ ...smallBtn, cursor: 'pointer' }}>
              Upload .txt
              <input type="file" accept=".txt,.md" onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = (ev) => setInputText(ev.target.result);
                reader.readAsText(file);
              }} style={{ display: 'none' }} />
            </label>
          </div>
        </div>
      )}

      {step >= 2 && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
          <div style={{ background: '#1a1d27', borderRadius: 14, padding: 18, border: '1px solid #2d3348' }}>
            <h3 style={{ marginBottom: 10, fontSize: 16 }}>Sanitized</h3>
            <pre style={{ whiteSpace: 'pre-wrap', fontSize: 14, lineHeight: 1.55, maxHeight: 280, overflow: 'auto', background: '#0f1117', padding: 12, borderRadius: 8 }}>
              {sanitizedText}
            </pre>
            <div style={{ marginTop: 10, fontSize: 13, color: '#9ca3af' }}>
              {redactedEntities.length} entities redacted
            </div>
          </div>
          <div style={{ background: '#1a1d27', borderRadius: 14, padding: 18, border: '1px solid #2d3348' }}>
            <h3 style={{ marginBottom: 10, fontSize: 16 }}>On-Device Gist</h3>
            <p style={{ fontSize: 15, lineHeight: 1.6 }}>{gist || '...'}</p>
            <div style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <span style={{ background: (inferenceSource || '').includes('device') ? '#065f46' : '#1e40af', padding: '4px 10px', borderRadius: 12, fontSize: 12 }}>
                {inferenceSource || 'on-device'}
              </span>
              {latency && <span style={{ fontSize: 12, color: '#9ca3af' }}>{latency}ms</span>}
              {receipt && <span style={{ fontSize: 12, color: '#6b7280' }}>Receipt: {receipt}</span>}
            </div>
          </div>
        </div>
      )}

      {step === 2 && sanitizedText && (
        <div style={{ textAlign: 'center', margin: '20px 0' }}>
          <button onClick={handleDeepAnalysis} disabled={loading} style={btnPrimary}>
            {loading ? 'Analyzing in cloud...' : 'Deep Analysis (Cloud, Sanitized Only)'}
          </button>
        </div>
      )}

      {step === 3 && analysis && (
        <div style={{ background: '#1a1d27', borderRadius: 14, padding: 20, border: '1px solid #2d3348', marginTop: 16 }}>
          <h3 style={{ marginBottom: 12 }}>Cloud Analysis</h3>
          <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.65 }}>{analysis}</div>
          <div style={{ marginTop: 12, fontSize: 12 }}>
            <span style={{ background: '#1e40af', padding: '4px 10px', borderRadius: 12 }}>
              Source: {inferenceSource || 'cloud'} {latency ? `· ${latency}ms` : ''}
            </span>
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div style={{ marginTop: 32 }}>
          <h3 style={{ fontSize: 15, marginBottom: 10, color: '#9ca3af' }}>Recent (local only)</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {history.slice(0, 5).map(h => (
              <div key={h.id} style={{ background: '#1a1d27', padding: '10px 14px', borderRadius: 10, fontSize: 13, border: '1px solid #2d3348' }}>
                {h.preview} · {h.entities} redacted · {h.source}
              </div>
            ))}
          </div>
        </div>
      )}

      <footer style={{ textAlign: 'center', marginTop: 48, color: '#6b7280', fontSize: 12 }}>
        PrivateShield · #BuildHybridAI 2026 · Firebase AI Logic Hybrid Inference
      </footer>
    </div>
  );
}

const btnPrimary = {
  background: 'linear-gradient(90deg, #3b82f6, #8b5cf6)',
  color: 'white',
  border: 'none',
  padding: '11px 22px',
  borderRadius: 10,
  fontWeight: 600,
  cursor: 'pointer',
  fontSize: 14,
};

const smallBtn = {
  background: '#374151',
  color: '#e5e7eb',
  border: 'none',
  padding: '8px 14px',
  borderRadius: 8,
  fontSize: 13,
  cursor: 'pointer',
};