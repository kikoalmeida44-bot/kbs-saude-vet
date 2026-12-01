const KBSWhatsApp = (() => {
  function cleanPhone(phone) {
    const digits = (phone || '').replace(/\D/g, '');
    if (!digits) return '';
    return digits.startsWith('55') ? digits : '55' + digits;
  }

  async function sendMessage(tenantId, targetPhone, messageText) {
    const db = KBSStore.getDB();
    const cfg = db.whatsappSettings[tenantId] || {};
    const phone = cleanPhone(targetPhone);

    if (!phone) {
      alert('Telefone/WhatsApp não informado.');
      return false;
    }

    if (cfg.endpoint) {
      try {
        await fetch(cfg.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(cfg.token ? { 'Authorization': `Bearer ${cfg.token}` } : {})
          },
          body: JSON.stringify({
            tenant_id: tenantId,
            phone,
            message: messageText
          })
        });
        alert('Mensagem enviada via API WhatsApp da unidade!');
        return true;
      } catch (err) {
        console.warn('Falha na API configurada, abrindo WhatsApp Web/App como contingência:', err);
      }
    }

    const url = `https://wa.me/${phone}?text=${encodeURIComponent(messageText)}`;
    window.open(url, '_blank');
    return true;
  }

  return { sendMessage };
})();
