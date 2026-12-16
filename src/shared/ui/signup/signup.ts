// The email sign-up form in the Subscribe menu: Decamp's weekly
// email, or just the major updates.
// Placeholder: there's no newsletter service yet, so nothing is sent.

const BAD_EMAIL = 'That email address doesn’t look right.';
const NOT_LIVE = 'Thanks! Sign-ups aren’t live yet, so nothing was sent.';

/** Wire a form with an email box and a .signup-note. */
export function wireSignup(form: HTMLFormElement) {
  const note = form.querySelector<HTMLElement>('.signup-note')!;
  const email = form.querySelector<HTMLInputElement>('input[type="email"]')!;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!email.checkValidity()) {
      note.textContent = BAD_EMAIL;
      email.focus();
    } else {
      // TODO: send the email and new FormData(form).get('frequency')
      // ('weekly' or 'major') to the newsletter service once one is chosen.
      note.textContent = NOT_LIVE;
    }
  });
}
