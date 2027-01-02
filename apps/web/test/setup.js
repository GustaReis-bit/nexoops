import { TextDecoder, TextEncoder } from 'node:util';

// O React Router usa as duas ao ser importado, e o jsdom não as oferece.
Object.assign(globalThis, { TextDecoder, TextEncoder });
