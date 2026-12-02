import fs from 'node:fs/promises';
const id = (process.env.GOOGLE_CLIENT_ID || '').trim();
if(id && !/^[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(id)) throw Error('Invalid OAuth web client ID. Do not enter a client secret.');
let text = await fs.readFile('config.js','utf8');
const pattern = /googleClientId:\s*(['"])[^'"\r\n]*\1/;
if(!pattern.test(text)) throw Error('Expected OAuth field not found');
text = text.replace(pattern, 'googleClientId: '+JSON.stringify(id));
await fs.writeFile('config.js',text);
console.log(id ? 'OAuth client ID configured (no user authentication tested).' : 'Google storage disabled until approved OAuth client ID is configured.');
