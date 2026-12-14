// Only loaded by the preview build. No Google script or live sign-in.
export async function loadMailboxButton() {
  let choose;
  return {
    initialize({ callback }) { choose = callback; },
    renderButton(host) {
      for (const credential of ['jordan@preview.example', 'outreach@preview.example', 'jordan@elsewhere.example']) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn-ghost block min-h-[44px] w-full text-left text-sm break-words';
        button.textContent = credential;
        button.onclick = () => choose({ credential });
        host.appendChild(button);
      }
    },
  };
}
