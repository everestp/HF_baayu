
import { useMemo } from "react";
import { AnchorProvider, Program } from "@coral-xyz/anchor";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
const idl = {
  version: "0.1.0",
  name: "baayu",
  instructions: [
    {
      name: "buyProduct",
      accounts: [
        { name: "user", isMut: true, isSigner: true },
        { name: "mint", isMut: false, isSigner: false },
        { name: "userTokenAccount", isMut: true, isSigner: false },
        { name: "treasuryTokenAccount", isMut: true, isSigner: false },
        { name: "tokenProgram", isMut: false, isSigner: false },
      ],
      args: [{ name: "amount", type: "u64" }],
    },
  ],
  accounts: [],
  metadata: { address: "GEhyzi99xh9FjaAw7ibTrruN4Uea2tbZnXJSnDLRybhX" },
};

const PROGRAM_ID = "GEhyzi99xh9FjaAw7ibTrruN4Uea2tbZnXJSnDLRybhX";

export const useProgram = () => {
  const wallet = useWallet();
  const { connection } = useConnection();

  return useMemo(() => {
    if (!wallet.publicKey || !wallet.signTransaction) return null;

    const provider = new AnchorProvider(
      connection,
      wallet,
      { commitment: "confirmed" }
    );

    return new Program(idl, PROGRAM_ID, provider);
  }, [wallet, connection]);
};
