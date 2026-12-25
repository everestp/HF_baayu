import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { ShieldCheck, ShieldX, Wallet, Activity, Globe2 } from "lucide-react";
import { isAdmin } from "../solana/breezo";
import TreasuryCard from "../components/superAdmin/TreasuryCard";
import WithdrawPanel from "../components/superAdmin/WithdrawPanel";
import OnboardNode from "../components/superAdmin/OnboardNode";
import styles from "./SuperAdminPage.module.css";

export default function SuperAdminPage() {
  const wallet = useWallet();
  return (
    <div className={styles.page}>
      <div className={styles.container}>
        {/* Header Section */}
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <div className={styles.badge}>
              <span className={styles.badgeMark} aria-hidden="true" />
              BAAYU.XYZ · System admin
            </div>
            <h1 className={styles.title}>Super Admin Panel</h1>
            <p className={styles.subtitle}>baayu.xyz • restricted access</p>
          </div>

          <div className={styles.headerRight}>
            {wallet.publicKey && (
              <div className={styles.walletChip}>
                <div className={styles.walletInfo}>
                  <span className={isAdmin(wallet) ? styles.dotGreen : styles.dotRed} />
                  <span className={styles.walletAddr}>
                    {wallet.publicKey.toBase58().slice(0, 4)}...{wallet.publicKey.toBase58().slice(-4)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </header>

        {!wallet.publicKey ? (
          <div className={styles.gate}>
            <div className={styles.gateIcon}><Wallet size={22} /></div>
            <h2 className={styles.gateTitle}>Authentication Required</h2>
            <p className={styles.gateSub}>Connect your Solana wallet to manage the BAAYU ecosystem.</p>
            <div className={styles.gateWallet}>
              <WalletMultiButton>Connect Wallet</WalletMultiButton>
            </div>
          </div>
        ) : !isAdmin(wallet) ? (
          <div className={styles.gate}>
            <div className={`${styles.gateIcon} ${styles.gateIconDanger}`}><ShieldX size={22} /></div>
            <h2 className={`${styles.gateTitle} ${styles.danger}`}>Access Denied</h2>
            <p className={styles.gateSub}>This wallet is not authorized for administrative actions.</p>
            <code className={styles.walletCode}>{wallet.publicKey.toBase58()}</code>
          </div>
        ) : (
          <main className={styles.mainContent}>
            {/* Top Stat Row */}
            <div className={styles.statsOverview}>
              <div className={styles.statMiniCard}>
                <span className={styles.statIcon}><Activity size={15} /></span>
                <div>
                  <span>Admin Session</span>
                  <strong className={styles.statGood}>Active</strong>
                </div>
              </div>
              <div className={styles.statMiniCard}>
                <span className={styles.statIcon}><ShieldCheck size={15} /></span>
                <div>
                  <span>Role</span>
                  <strong>Verified admin</strong>
                </div>
              </div>
              <div className={styles.statMiniCard}>
                <span className={styles.statIcon}><Wallet size={15} /></span>
                <div>
                  <span>Connected wallet</span>
                  <strong className={styles.mono}>
                    {wallet.publicKey.toBase58().slice(0, 6)}...{wallet.publicKey.toBase58().slice(-6)}
                  </strong>
                </div>
              </div>
              <div className={styles.statMiniCard}>
                <span className={styles.statIcon}><Globe2 size={15} /></span>
                <div>
                  <span>Network</span>
                  <strong>Solana Devnet</strong>
                </div>
              </div>
            </div>

            <div className={styles.grid}>
              <section className={styles.colLeft}>
                <TreasuryCard />
              </section>
              <section className={styles.colRight}>
                <WithdrawPanel />
                <OnboardNode />
              </section>
            </div>
          </main>
        )}
      </div>
    </div>
  );
}
