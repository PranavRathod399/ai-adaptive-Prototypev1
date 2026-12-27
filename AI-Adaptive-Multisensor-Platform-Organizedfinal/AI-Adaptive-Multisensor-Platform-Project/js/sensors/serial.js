// Read-only ESP32 interface. Keep the browser port chooser in a trusted click.
(() => {
  'use strict';

  const MAX_LINE_BYTES = 1024;
  let serial;
  try {
    if (window.isSecureContext !== false && document.permissionsPolicy?.allowsFeature('serial')!==false) serial = window.navigator.serial;
  } catch {
    // An embedding page may block serial access.
  }
  const supported = typeof serial?.requestPort === 'function';
  let current = null;

  function notify(callback, message) {
    if (typeof callback !== 'function') return;
    try {
      callback(message);
    } catch {
      console.error('The dashboard could not display a serial status update.');
    }
  }

  function processLine(session, decoder, bytes) {
    let frame;
    try {
      const line = decoder.decode(bytes).trim();
      if (!line) return;
      notify(session.onLine, line);
      frame = session.parse(line);
    } catch {
      notify(session.onMalformed, 'Unrecognized reading. Check the baud rate and data format.');
      return;
    }
    if (!frame) return;
    try {
      session.onFrame(frame);
    } catch {
      stop(session, 'The dashboard could not process a sensor reading.');
    }
  }

  async function receive(session) {
    // Bound memory even if a misconfigured sender never emits a newline.
    const bytes = new Uint8Array(MAX_LINE_BYTES);
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let length = 0;
    let dropping = false;
    try {
      while (!session.stopping) {
        const { value, done } = await session.reader.read();
        if (session.stopping || done) break;
        for (const byte of value) {
          if (session.stopping) break;
          if (byte === 10 || byte === 13) {
            if (!dropping && length) processLine(session, decoder, bytes.subarray(0, length));
            length = 0;
            dropping = false;
          } else if (!dropping) {
            if (length < MAX_LINE_BYTES) {
              bytes[length++] = byte;
            } else {
              dropping = true;
              notify(session.onMalformed, 'Sensor line exceeded 1024 bytes and was skipped.');
            }
          }
        }
      }
    } catch {
      if (!session.stopping) await stop(session, 'Serial read failed. Check the USB cable and reconnect.');
      return;
    }
    if (!session.stopping) await stop(session, 'The serial device disconnected.');
  }

  // Unplug, read failure and a user disconnect can all happen together.
  function stop(session, reason) {
    if (session.cleanup) return session.cleanup;
    session.stopping = true;
    session.online = false;
    session.cleanup = Promise.resolve().then(async () => {
      if (session.opening) {
        try { await session.opening; } catch { /* The port never opened. */ }
      }
      if (session.unplug) session.port.removeEventListener?.('disconnect', session.unplug);
      if (session.reader) {
        try { await session.reader.cancel(); } catch { /* Already disconnected. */ }
        session.reader.releaseLock();
      }
      let closeFailed = false;
      if (session.opened) {
        try { await session.port.close(); } catch { closeFailed = true; }
      }
      if (current === session) current = null;
      if (reason) notify(session.onDisconnect, reason);
      return closeFailed;
    });
    return session.cleanup;
  }

  async function connect(onFrame, onDisconnect, onMalformed, options={}, onLine) {
    if (!supported) throw new Error('Web Serial is unavailable. Use desktop Chrome or Edge on HTTPS or localhost.');
    if (current) throw new Error('A serial connection is already active or pending.');
    if (typeof onFrame !== 'function') throw new Error('A sensor reading handler is required.');
    const session = { onFrame, onDisconnect, onMalformed, onLine, parse:DeviceDecoder.create(options.mode||'auto') };
    current = session;
    try {
      // Keep requestPort in the original click's user activation.
      const port = await serial.requestPort();
      if (session.stopping) throw new Error();
      session.port = port;
      session.opening = port.open({ baudRate: options.baud||115200 }).then(() => { session.opened = true; });
      await session.opening;
      if (session.stopping) throw new Error();
      session.reader = port.readable.getReader();
      session.unplug = () => stop(session, 'The serial device disconnected.');
      port.addEventListener?.('disconnect', session.unplug);
      session.online = true;
      // Let the consumer initialize the session before the first buffered line.
      setTimeout(()=>{if(!session.stopping)void receive(session)},0);
    } catch (error) {
      const canceled = session.stopping;
      await stop(session);
      if (canceled) throw new Error('Serial connection canceled.');
      if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') {
        throw new Error('Serial access is blocked. Open the dashboard directly and allow serial access.');
      }
      if (!session.port) {
        if (error?.name === 'NotFoundError' || error?.name === 'AbortError') {
          throw new Error('No serial port was selected.');
        }
        throw new Error('Could not select a serial device. Check the USB connection and retry.');
      }
      throw new Error('Could not open the serial reader. Close any other serial monitor and reconnect.');
    }
  }

  async function disconnect() {
    if (current && await stop(current)) {
      throw new Error('Could not close the serial port. Unplug the device before reconnecting.');
    }
  }

  window.SerialInput = Object.freeze({
    supported,
    get connected() { return current?.online === true; },
    connect,
    disconnect
  });
})();
