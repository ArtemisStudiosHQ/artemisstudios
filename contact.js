import { esc, getClient, loadLocal, loadOnline } from './catalog.js?v=20261215a';

const form = document.querySelector('#contact-form');
const panel = document.querySelector('#contact-panel');
const status = document.querySelector('#contact-status');
const productSelect = form.elements.project;
const params = new URLSearchParams(location.search);

const say = (message, kind = '') => { status.textContent = message; status.className = `form-status${kind ? ` is-${kind}` : ''}`; };

// Fill the product list, and pre-pick one when the visitor came from a project page.
(async () => {
  const projects = (await loadOnline()) || (await loadLocal());
  productSelect.insertAdjacentHTML('beforeend', projects.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join(''));
  const wanted = params.get('project');
  if (wanted && projects.some(p => p.id === wanted)) productSelect.value = wanted;
})();
const topic = params.get('topic');
if (topic && [...form.elements.topic.options].some(o => o.value === topic)) form.elements.topic.value = topic;

// Project mode: "Start a Project" buttons open this page with ?topic=project, and the form asks about the project.
const PROJECT_PREFIX_ROOM = 300;  // space kept for the project details added in front of the message
const title = document.querySelector('#contact-title');
const intro = document.querySelector('#contact-intro');
const normalText = { title: title.textContent, intro: intro.textContent, page: document.title };
function showMode() {
  const project = form.elements.topic.value === 'project';
  // The page's styles give fields their own display, so show and hide them with style.display.
  document.querySelector('#project-fields').style.display = project ? 'grid' : 'none';
  document.querySelector('#product-field').style.display = project ? 'none' : '';
  document.querySelector('#message-label').textContent = project ? 'Describe your idea' : 'Message';
  form.elements.message.placeholder = project ? 'What should it do, who will use it, and what problem does it solve? Plain words are perfect.' : '';
  form.elements.message.maxLength = project ? 5000 - PROJECT_PREFIX_ROOM : 5000;
  title.textContent = project ? 'Tell us about your project' : normalText.title;
  intro.textContent = project ? "Have an idea? Let's build it. Tell us what you need, and we'll get back to you by email to talk it through. No commitment, and no question is too small." : normalText.intro;
  document.title = project ? 'Start a Project · Artemis Studios' : normalText.page;
}
form.elements.topic.addEventListener('change', showMode);
showMode();

const emailOk = value => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);

form.addEventListener('submit', async event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  const name = String(data.name || '').trim();
  const email = String(data.email || '').trim();
  let message = String(data.message || '').trim();

  form.querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
  const problems = [];
  if (!name) problems.push(['name', 'Add your name.']);
  if (!emailOk(email)) problems.push(['email', 'Add an email address we can reply to, like name@example.com.']);
  if (message.length < 5) problems.push(['message', 'Write a message, even a short one.']);
  if (problems.length) {
    problems.forEach(([field]) => form.elements[field].setAttribute('aria-invalid', 'true'));
    form.elements[problems[0][0]].focus();
    say(problems[0][1], 'error');
    return;
  }

  // Bots fill in the hidden field. Act as if it worked and send nothing.
  if (data.website) { showSent(email); return; }

  let last = 0;
  try { last = Number(localStorage.getItem('contact-last-sent')) || 0; } catch {}
  if (Date.now() - last < 30_000) { say('Message already sent. Wait a few seconds before sending another.', 'error'); return; }

  // The database keeps its five topics, so a project is saved as "business" with the details on top of the message.
  let savedTopic = data.topic || 'general';
  if (savedTopic === 'project') {
    savedTopic = 'business';
    const budget = String(data.budget || '').trim().slice(0, 80);
    message = [
      'NEW PROJECT ENQUIRY',
      `What they need: ${data.kind || 'Not sure yet'}`,
      `When: ${data.timeline || 'Not sure yet'}`,
      `Budget: ${budget || 'Not given'}`,
      '',
      message,
    ].join('\n').slice(0, 5000);
  }

  const button = form.querySelector('[type=submit]');
  button.disabled = true;
  say('Sending…');
  try {
    const client = await getClient();
    if (!client) throw Object.assign(new Error('offline'), { code: 'no-client' });
    const { error } = await client.from('contact_messages').insert({
      name, email, message,
      topic: savedTopic,
      project_id: data.topic === 'project' ? null : (data.project || null),
    });
    if (error) throw error;
    try { localStorage.setItem('contact-last-sent', String(Date.now())); } catch {}
    showSent(email);
  } catch (error) {
    console.warn(error);
    const missing = ['42P01', 'PGRST205', 'no-client'].includes(error?.code);
    say(missing
      ? "Messages can't be sent from the website yet. Try again later."
      : "Your message didn't send. Check your connection and try again.", 'error');
    button.disabled = false;
  }
});

function showSent(email) {
  panel.innerHTML = `<div class="contact-sent" tabindex="-1"><h2>Message sent</h2><p>Thanks for writing. We'll reply to <b>${esc(email)}</b>.</p><a class="text-link" href="index.html#work">Back to the projects</a></div>`;
  panel.querySelector('.contact-sent').focus();
}
