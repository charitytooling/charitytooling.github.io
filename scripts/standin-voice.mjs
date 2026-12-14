// Only the local walkthrough aliases the voice SDK to this silent device.
// The normal in-tab call lifecycle, mute and hang-up handlers run unchanged.
export class Device {
  constructor(token) {
    if (token !== 'preview-only') throw new Error('Expected a simulated call.');
  }
  on() {}
  destroy() {}
  async connect() {
    const listeners = new Map();
    let muted = false;
    return {
      on(event, fn) {
        listeners.set(event, fn);
        if (event === 'accept') queueMicrotask(fn);
      },
      mute(value) {
        muted = value;
        listeners.get('mute')?.(muted);
      },
      isMuted: () => muted,
      sendDigits() {},
      disconnect: () => listeners.get('disconnect')?.(),
    };
  }
}
