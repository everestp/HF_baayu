import { PublicKey } from "@solana/web3.js";

export const PROGRAM_ID = new PublicKey(import.meta.env.VITE_PROGRAM_ID);
export const BREEZO_MINT = new PublicKey(import.meta.env.VITE_BREEZO_MINT);
export const ADMIN_WALLET = new PublicKey(import.meta.env.VITE_ADMIN_WALLET);

export const BREEZO_DECIMALS = 9;
export const BREEZO_FACTOR = 10n ** 9n;
