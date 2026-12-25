
import { PublicKey, Transaction } from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
  createAssociatedTokenAccountInstruction,
} from "@solana/spl-token";
import BN from "bn.js";

// ================= CONFIG =================

export const PROGRAM_ID = new PublicKey(
  "GEhyzi99xh9FjaAw7ibTrruN4Uea2tbZnXJSnDLRybhX"
);

export const BREEZO_MINT = new PublicKey(
  "ErgBv2SkMfdeuq5UVRYC4ZXJ2JpbLxo3odafjsdC2WAy"
);

export const ADMIN_WALLET = new PublicKey(
  "CSsoGfDsa1RA6LSgbi7LLgtNW7LmeypUUyTcxFaDLgXQ"
);

// ================= NEW TREASURY =================

// Derive treasury PDA using the new program ID.
export const [TREASURY_AUTHORITY] =
  PublicKey.findProgramAddressSync(
    [Buffer.from("treasury")],
    PROGRAM_ID
  );

// Derive the new BREEZO treasury ATA.
export const TREASURY_TOKEN_ACCOUNT =
  getAssociatedTokenAddressSync(
    BREEZO_MINT,
    TREASURY_AUTHORITY,
    true,
    TOKEN_PROGRAM_ID,
    ASSOCIATED_TOKEN_PROGRAM_ID
  );

// ================= ADMIN CHECK =================

export const isAdmin = (wallet) =>
  wallet?.publicKey?.equals(ADMIN_WALLET) ?? false;

// ================= INITIALIZE TREASURY =================

export const initializeTreasury = async (
  wallet,
  connection
) => {
  if (!wallet?.publicKey) {
    throw new Error("Wallet not connected");
  }

  if (!isAdmin(wallet)) {
    throw new Error("Only admin can initialize treasury");
  }

  const existing = await connection.getAccountInfo(
    TREASURY_TOKEN_ACCOUNT
  );

  if (existing) {
    throw new Error("Treasury ATA already exists");
  }

  const tx = new Transaction().add(
    createAssociatedTokenAccountInstruction(
      wallet.publicKey,
      TREASURY_TOKEN_ACCOUNT,
      TREASURY_AUTHORITY,
      BREEZO_MINT,
      TOKEN_PROGRAM_ID,
      ASSOCIATED_TOKEN_PROGRAM_ID
    )
  );

  const { blockhash, lastValidBlockHeight } =
    await connection.getLatestBlockhash();

  tx.recentBlockhash = blockhash;
  tx.feePayer = wallet.publicKey;

  const signed = await wallet.signTransaction(tx);

  const signature = await connection.sendRawTransaction(
    signed.serialize()
  );

  await connection.confirmTransaction(
    { signature, blockhash, lastValidBlockHeight },
    "confirmed"
  );

  return signature;
};

// ================= TREASURY BALANCE =================

export const getTreasuryBalance = async (connection) => {
  const info = await connection.getAccountInfo(
    TREASURY_TOKEN_ACCOUNT
  );

  if (!info) {
    return 0;
  }

  if (!info.owner.equals(TOKEN_PROGRAM_ID)) {
    throw new Error("Invalid treasury token account owner");
  }

  const parsed = await connection.getParsedAccountInfo(
    TREASURY_TOKEN_ACCOUNT
  );

  const tokenInfo = parsed.value?.data;

  if (!tokenInfo || !("parsed" in tokenInfo)) {
    throw new Error("Invalid token account data");
  }

  const accountData = tokenInfo.parsed.info;

  if (
    accountData.mint !== BREEZO_MINT.toBase58() ||
    accountData.owner !== TREASURY_AUTHORITY.toBase58()
  ) {
    throw new Error("Treasury mint or authority mismatch");
  }

  return Number(accountData.tokenAmount.uiAmount ?? 0);
};


// ================= WITHDRAW =================

export const withdrawTreasury = async (
  program,
  wallet,
  connection,
  amount,
  destination,
  setStatus = () => {}
) => {
  if (!wallet?.publicKey) {
    throw new Error("Wallet not connected");
  }

  if (!isAdmin(wallet)) {
    throw new Error("Unauthorized: Admin only");
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Invalid withdrawal amount");
  }

  const destKey = new PublicKey(destination);

  setStatus("Checking treasury...");

  // Verify treasury exists and has the expected authority.
  const treasuryBalance = await getTreasuryBalance(connection);

  if (amount > treasuryBalance) {
    throw new Error("Insufficient treasury balance");
  }

  // Verify mint and determine its token program.
  const mintAccountInfo = await connection.getAccountInfo(BREEZO_MINT);

  if (!mintAccountInfo) {
    throw new Error("BREEZO mint not found");
  }

  const tokenProgramId = mintAccountInfo.owner;

  if (
    !tokenProgramId.equals(TOKEN_PROGRAM_ID)
  ) {
    throw new Error(
      "BREEZO mint is not owned by the original SPL Token Program. Update token program support first."
    );
  }

  const mintInfo = await connection.getParsedAccountInfo(BREEZO_MINT);
  const mintData = mintInfo.value?.data;

  if (!mintData || !("parsed" in mintData)) {
    throw new Error("Unable to read BREEZO mint");
  }

  const decimals = mintData.parsed.info.decimals;

  const amountString = amount.toFixed(decimals);
  const [whole, fraction = ""] = amountString.split(".");

  const bnAmount = new BN(
    BigInt(whole + fraction.padEnd(decimals, "0")).toString()
  );

  if (bnAmount.isZero()) {
    throw new Error("Withdrawal amount is too small");
  }

  // The Anchor constraint expects the admin's token account.
  const adminTokenAccount = getAssociatedTokenAddressSync(
    BREEZO_MINT,
    wallet.publicKey,
    false,
    tokenProgramId,
    ASSOCIATED_TOKEN_PROGRAM_ID
  );

  setStatus("Checking admin token account...");

  const ataInfo = await connection.getAccountInfo(adminTokenAccount);

  if (!ataInfo) {
    setStatus("Creating admin token account...");

    const createAtaTx = new Transaction().add(
      createAssociatedTokenAccountInstruction(
        wallet.publicKey,
        adminTokenAccount,
        wallet.publicKey,
        BREEZO_MINT,
        tokenProgramId,
        ASSOCIATED_TOKEN_PROGRAM_ID
      )
    );

    const { blockhash, lastValidBlockHeight } =
      await connection.getLatestBlockhash();

    createAtaTx.recentBlockhash = blockhash;
    createAtaTx.feePayer = wallet.publicKey;

    const signed = await wallet.signTransaction(createAtaTx);

    const signature = await connection.sendRawTransaction(
      signed.serialize()
    );

    await connection.confirmTransaction(
      { signature, blockhash, lastValidBlockHeight },
      "confirmed"
    );
  }

  // Execute withdrawal.
  setStatus("Executing treasury withdrawal...");

  const txSig = await program.methods
    .withdrawTreasury(bnAmount)
    .accounts({
      admin: wallet.publicKey,
      mint: BREEZO_MINT,
      treasuryTokenAccount: TREASURY_TOKEN_ACCOUNT,
      treasuryAuthority: TREASURY_AUTHORITY,
      adminTokenAccount,
      tokenProgram: tokenProgramId,
    })
    .rpc();

  setStatus("Withdrawal successful");

  return txSig;
};
