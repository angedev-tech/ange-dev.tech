/* Enregistre les demandes dans la boîte de réception Supabase. */
(function () {
  'use strict';

  const config = window.ADMIN_CONFIG || {};
  const uuid = () => {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  };

  window.createMessageSubmissionId = uuid;

  window.saveMessageToInbox = async (message) => {
    if (!config.supabaseUrl || !config.supabaseAnonKey) {
      throw new Error('Configuration Supabase publique absente.');
    }

    const response = await fetch(`${config.supabaseUrl.replace(/\/$/, '')}/functions/v1/submit-contact`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: config.supabaseAnonKey
      },
      body: JSON.stringify(message)
    });

    if (!response.ok) {
      let detail = '';
      try {
        const result = await response.json();
        detail = result.error || '';
      } catch (error) {
        // Keep the public error generic if the function returned no JSON.
      }
      throw new Error(detail || `Échec de l’enregistrement (${response.status}).`);
    }

    return response.json();
  };
})();
