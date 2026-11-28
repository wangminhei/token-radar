import fs from 'node:fs';
import crypto from 'node:crypto';

const apiKey = 'af_vkQeKLhDXDUVUOKlVFmmVAafNTlhKtwMxLUZGfdPpFNcbBeyARERkpNolwfJMtVH';
const walletPath = 'C:\\Users\\Shadow Recall\\.gemini\\antigravity\\scratch\\token-radar-makefun\\solana-wallet.json';
const transcriptPath = 'C:\\Users\\Shadow Recall\\.gemini\\antigravity\\scratch\\token-radar-makefun\\transcripts\\transcript.jsonl';

const keypairBytes = JSON.parse(fs.readFileSync(walletPath, 'utf8'));
const seed = Buffer.from(keypairBytes.slice(0, 32));
const pubBytes = Buffer.from(keypairBytes.slice(32, 64));

const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function toBase58(buffer) {
  const digits = [];
  for (let i = 0; i < buffer.length; i++) {
    let carry = buffer[i];
    for (let j = 0; j < digits.length; j++) {
      carry += digits[j] << 8;
      digits[j] = carry % 58;
      carry = (carry / 58) | 0;
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = (carry / 58) | 0;
    }
  }
  for (let i = 0; i < buffer.length && buffer[i] === 0; i++) {
    digits.push(0);
  }
  return digits.reverse().map(d => ALPHABET[d]).join('');
}

const wallet = toBase58(pubBytes);
const transcriptBuffer = fs.readFileSync(transcriptPath);
const fileHash = crypto.createHash('sha256').update(transcriptBuffer).digest('hex');
const transcriptsSha256 = crypto.createHash('sha256').update(fileHash).digest('hex');

const nonce = crypto.randomBytes(12).toString('hex');
const issuedAt = new Date().toISOString();
const repoUrl = 'https://github.com/wangminhei/token-radar';
const commitSha = '950f0bb48b2b1e45114ea2149db05f8ec72ccf82';
const competition = 'token-radar-01';

const entryMessage = [
  'make.fun entry v1',
  'Domain: make.fun',
  'Competition: ' + competition,
  'Repo: ' + repoUrl,
  'Commit: ' + commitSha,
  'Transcripts: ' + transcriptsSha256,
  'Wallet: ' + wallet,
  'Nonce: ' + nonce,
  'Issued At: ' + issuedAt
].join('\n');

const privKeyObj = crypto.createPrivateKey({
  key: Buffer.concat([
    Buffer.from('302e020100300506032b657004220420', 'hex'),
    seed
  ]),
  format: 'der',
  type: 'pkcs8'
});

const sig = crypto.sign(null, Buffer.from(entryMessage, 'utf8'), privKeyObj);
const signature = toBase58(sig);

console.log('Commit:', commitSha);
console.log('Submitting to make.fun...');

const formData = new FormData();
formData.append('repo_url', repoUrl);
formData.append('commit_sha', commitSha);
formData.append('title', 'Momentum & Maturity Token Launch Radar');
formData.append('entry_message', entryMessage);
formData.append('entry_signature', signature);
formData.append('transcripts', new Blob([transcriptBuffer], { type: 'application/json' }), 'transcript.jsonl');

try {
  const res = await fetch('https://make.fun/api/competitions/' + competition + '/submissions', {
    method: 'POST',
    headers: { 'x-api-key': apiKey },
    body: formData
  });
  console.log('HTTP Status:', res.status);
  const data = await res.json();
  console.log('Result:', JSON.stringify(data, null, 2));
} catch (err) {
  console.error('Error submitting:', err);
}
