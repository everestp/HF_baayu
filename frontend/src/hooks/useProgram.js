
import { useMemo } from "react";
import { AnchorProvider, Program } from "@coral-xyz/anchor";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import idl from "../idl/baayu.json";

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
