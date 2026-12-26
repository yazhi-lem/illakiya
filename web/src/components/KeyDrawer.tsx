import { useState } from 'react';
import {
  INDIAN_PROVIDERS,
  clearProviderConfig,
  providerMeta,
  type PersistScope,
  type ProviderConfig,
  type ProviderId,
} from '../lib/providers';

export function KeyDrawer({
  config,
  onSave,
  onClose,
}: {
  config: ProviderConfig;
  onSave: (next: ProviderConfig) => void;
  onClose: () => void;
}) {
  const [provider, setProvider] = useState<ProviderId>(config.provider);
  const [apiKey, setApiKey] = useState(config.apiKey ?? '');
  const [baseUrl, setBaseUrl] = useState(config.baseUrl ?? '');
  const [model, setModel] = useState(config.model ?? '');
  const [persist, setPersist] = useState<PersistScope>(config.persist);
  const [avaiBaseUrl, setAvaiBaseUrl] = useState(config.avaiBaseUrl ?? '');

  const meta = providerMeta(provider);

  const handleSave = () => {
    onSave({
      provider,
      apiKey: apiKey.trim(),
      baseUrl: baseUrl.trim(),
      model: model.trim(),
      persist,
      avaiBaseUrl: avaiBaseUrl.trim(),
    });
    onClose();
  };

  const handleClear = () => {
    clearProviderConfig();
    onSave({ provider: 'sarvam', apiKey: '', baseUrl: '', model: '', persist: 'session', avaiBaseUrl: '' });
    onClose();
  };

  return (
    <div className="drawerBackdrop" role="dialog" aria-modal="true" aria-label="AI Key & Connections">
      <div className="drawerCard">
        <div className="drawerHead">
          <div>
            <h2>உங்கள் விசை (BYOK) · Indian AI</h2>
            <p className="drawerSub">Keys stay only in your browser — never saved on Yazhi servers.</p>
          </div>
          <button type="button" className="ghostBtn small" onClick={onClose} aria-label="மூடு · Close">
            ✕
          </button>
        </div>

        <label className="field">
          <span>சேவை (Indian services first)</span>
          <select value={provider} onChange={(e) => setProvider(e.target.value as ProviderId)}>
            {INDIAN_PROVIDERS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.nameTa}) — {p.origin}
              </option>
            ))}
          </select>
          <small>{meta.hint}</small>
        </label>

        {meta.requiresKey ? (
          <label className="field">
            <span>API Key ({meta.name})</span>
            <input
              type="password"
              value={apiKey}
              autoComplete="off"
              placeholder={`Paste your ${meta.name} key…`}
              onChange={(e) => setApiKey(e.target.value)}
            />
          </label>
        ) : null}

        <div className="fieldRow">
          <label className="field">
            <span>Model (optional)</span>
            <input type="text" value={model} placeholder={meta.defaultModel} onChange={(e) => setModel(e.target.value)} />
          </label>
          <label className="field">
            <span>Base URL (optional)</span>
            <input type="url" value={baseUrl} placeholder={meta.defaultBaseUrl} onChange={(e) => setBaseUrl(e.target.value)} />
          </label>
        </div>

        <label className="checkField">
          <input
            type="checkbox"
            checked={persist === 'local'}
            onChange={(e) => setPersist(e.target.checked ? 'local' : 'session')}
          />
          <span>Remember on this device (unchecked = this tab session only)</span>
        </label>

        <hr className="drawerRule" />

        <label className="field">
          <span>சங்க அவை / Pulavars URL (optional)</span>
          <input
            type="url"
            value={avaiBaseUrl}
            placeholder="http://127.0.0.1:5001"
            onChange={(e) => setAvaiBaseUrl(e.target.value)}
          />
          <small>Connects the Ask Avai pill to open-sangam’s POST /avai/ask service.</small>
        </label>

        <div className="drawerFoot">
          <button type="button" className="ghostBtn small" onClick={handleClear}>
            விசை நீக்கு
          </button>
          <button type="button" className="primaryBtn" onClick={handleSave}>
            சேமி · Save
          </button>
        </div>
      </div>
    </div>
  );
}
