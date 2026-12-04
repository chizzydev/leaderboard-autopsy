const SOLANA_RPC_URL = process.env.SOLANA_RPC_URL;
function log(message) { return message; }
log(`SOLANA_RPC_URL=${SOLANA_RPC_URL}`);
export const rpcForRequests = SOLANA_RPC_URL;
