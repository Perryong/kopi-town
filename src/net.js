// Connection to the Kopi Town room server. The game keeps running solo if it can't connect.
export class Net {
  constructor({ room, name, shirt, getState, handlers }) {
    this.room = room; this.name = name; this.shirt = shirt; this.getState = getState; this.h = handlers;
    this.id = null; this.online = false; this.chat = [];
    this.connect();
    setInterval(() => this.sendState(), 100); // 10 Hz
  }

  url() {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const host = new URLSearchParams(location.search).get('server') || location.host;
    return `${proto}://${host}/ws?room=${encodeURIComponent(this.room)}`;
  }

  connect() {
    let ws;
    try { ws = new WebSocket(this.url()); } catch { return this.retry(); }
    this.ws = ws;
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', name: this.name, shirt: this.shirt, ...this.getState() }));
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.t === 'welcome') { this.id = m.id; this.online = true; this.chat = m.chat; }
      this.h[m.t]?.(m);
    };
    ws.onclose = () => { if (this.online) this.h.offline?.(); this.online = false; this.id = null; this.retry(); };
    ws.onerror = () => ws.close();
  }

  retry() { clearTimeout(this.rt); this.rt = setTimeout(() => this.connect(), 3000); }
  send(m) { if (this.online && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  sendState() { if (this.online) this.send({ t: 's', ...this.getState() }); }
  say(i) { this.send({ t: 'chat', i }); }
  rename(name) { this.name = name; this.send({ t: 'name', name }); }
}
