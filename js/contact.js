const contactForm = document.getElementById('contactForm');
const submitBtn = document.getElementById('submitBtn');
const formSuccess = document.getElementById('formSuccess');
const formError = document.getElementById('formError');

if (contactForm) {
  let submissionId = window.createMessageSubmissionId();
  const defaultSuccessText = formSuccess ? formSuccess.textContent : '';
  const defaultButtonMarkup = submitBtn ? submitBtn.innerHTML : '';

  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Envoi en cours...';
    }
    if (formSuccess) formSuccess.style.display = 'none';
    if (formError) formError.style.display = 'none';

    const honeypot = contactForm.elements._gotcha;
    if (honeypot && honeypot.value) {
      contactForm.reset();
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = defaultButtonMarkup;
      }
      return;
    }

    const values = new FormData(contactForm);
    const inboxMessage = {
      submission_id: submissionId,
      name: values.get('name'),
      email: values.get('email'),
      phone: values.get('phone'),
      subject: values.get('subject'),
      message: values.get('message'),
      honeypot: ''
    };

    const emailSubmission = fetch(contactForm.action, {
      method: 'POST',
      body: values,
      headers: { Accept: 'application/json' }
    }).then((response) => {
      if (!response.ok) throw new Error(`Formspree HTTP ${response.status}`);
      return true;
    });

    const [inboxResult, emailResult] = await Promise.allSettled([
      window.saveMessageToInbox(inboxMessage),
      emailSubmission
    ]);
    const inboxSaved = inboxResult.status === 'fulfilled';
    const emailSent = emailResult.status === 'fulfilled';

    if (inboxSaved || emailSent) {
      if (formSuccess) {
        formSuccess.textContent = inboxSaved && emailSent
          ? defaultSuccessText
          : inboxSaved
            ? 'Votre message est enregistré dans ma boîte de réception. La notification par e-mail est indisponible pour le moment.'
            : 'Votre message a été transmis par e-mail, mais la synchronisation avec ma boîte de réception a échoué. Vous pouvez aussi m’écrire directement par e-mail.';
        formSuccess.style.display = 'block';
      }
      contactForm.reset();
      submissionId = window.createMessageSubmissionId();
    } else {
      console.error('[Contact] Échec de l’envoi et de l’enregistrement.', {
        inbox: inboxResult.reason,
        email: emailResult.reason
      });
      if (formError) formError.style.display = 'block';
    }

    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg> Envoyer le message';
    }
    setTimeout(() => {
      if (formSuccess) {
        formSuccess.style.display = 'none';
        formSuccess.textContent = defaultSuccessText;
      }
      if (formError) formError.style.display = 'none';
    }, 8000);
  });
}
