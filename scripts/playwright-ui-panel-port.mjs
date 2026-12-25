// Playwright's UI loads the panel with the recorded steps from a second server on a random port, and has no option to
// choose it. Docker can only publish a known port, so this gives that server a fixed one. Loaded by start-playwright-ui.sh.
import {Server} from 'node:net';

const PANEL_PORT = 8124;
const listen = Server.prototype.listen;

Server.prototype.listen = function (port, host, ...rest) {
    return listen.call(this, port === 0 && host === '0.0.0.0' ? PANEL_PORT : port, host, ...rest);
};
