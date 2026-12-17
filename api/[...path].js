// Every /api/* route is handled by index.js. Re-export `config` too, so Vercel
// keeps the request body as raw bytes for image/video uploads instead of
// parsing it before the handler receives it.
export {default, config} from './index.js';
