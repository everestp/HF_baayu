fetch("https://api.devnet.solana.com")
  .then(res => res.text())
  .then(console.log)
  .catch(console.error);