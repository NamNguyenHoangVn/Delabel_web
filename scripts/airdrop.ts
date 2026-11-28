import { Connection, Keypair, LAMPORTS_PER_SOL } from '@solana/web3.js';

async function main() {
  const connection = new Connection('https://api.devnet.solana.com', 'confirmed');
  const kp = await Keypair.generate();

  console.log('Public Key Treasury:', kp.publicKey.toBase58());
  console.log('TREASURY_SECRET (dán vào .env.local):');
  console.log(JSON.stringify(Array.from(kp.secretKey)));

  console.log('\nĐang xin airdrop 1 SOL từ Solana Devnet...');
  try {
    const sig = await connection.requestAirdrop(kp.publicKey, 1 * LAMPORTS_PER_SOL);
    await connection.confirmTransaction(sig, 'confirmed');
    const bal = await connection.getBalance(kp.publicKey);
    console.log(`Thành công! Số dư hiện tại: ${Number(bal) / LAMPORTS_PER_SOL} SOL`);
  } catch (err) {
    console.error('Airdrop tự động bị giới hạn rate-limit. Hãy copy Public Key ở trên vào https://faucet.solana.com để nhận SOL thủ công.');
    console.error(err);
  }
}

main();
