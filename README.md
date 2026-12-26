# 🌿 Baayu — Decentralized Environmental Monitoring Network

> **Decentralizing Environmental Intelligence, One Sensor at a Time.**

Baayu is a Decentralized Physical Infrastructure Network (DePIN) that connects physical IoT sensor devices to a shared environmental monitoring platform, powered by Solana.

By combining ESP32-based environmental sensors, real-time data processing, weather forecasting, and blockchain-based incentives, Baayu enables individuals and communities to contribute environmental data and earn rewards for operating physical sensor nodes.

Our vision is to build a distributed network of environmental monitoring stations that makes reliable, localized environmental information more accessible.

**Built for HackFest 2026 — Lumbini Technological University, Nepalgunj.**

---

## 📋 Table of Contents

- [The Problem](#-1-the-problem)
- [Our Solution](#-2-our-solution)
- [System Architecture](#-3-system-architecture)
- [How Baayu Works](#-4-how-baayu-works)
- [Why Blockchain Instead of Web2 Rewards?](#-5-why-blockchain-instead-of-web2-rewards)
- [Security and Trust](#-6-security-and-trust)
- [Environmental Intelligence](#-7-environmental-intelligence--weather-forecasting)
- [Developer API](#-8-developer-api)
- [Solana Smart Contract](#-9-solana-smart-contract)
- [Real-World Applications](#-10-real-world-applications)
- [Future Roadmap](#-11-future-roadmap)
- [Technology Stack](#-12-technology-stack)
- [Getting Started](#-13-getting-started)
- [Our Team](#-14-our-team)
- [Our Vision](#-15-our-vision)

---

## 🌍 1. The Problem

Environmental monitoring is essential for public health, agriculture, urban planning, and climate awareness. However, access to reliable, localized environmental data remains a challenge.

Traditional environmental monitoring systems face several limitations:

- **Centralized infrastructure:** Monitoring networks often depend on a limited number of institutions and monitoring stations.
- **Limited geographical coverage:** Rural communities and smaller cities may lack sufficient environmental monitoring infrastructure.
- **Expensive deployment:** Establishing and maintaining professional monitoring stations can be costly.
- **Data accessibility:** Environmental information is not always easily accessible to independent developers and researchers.
- **Lack of contributor incentives:** Individuals who deploy and maintain environmental sensors generally have no transparent mechanism to receive rewards for contributing useful data.
- **Limited transparency:** Centralized reward databases require users to trust the organization maintaining their balances.

### The opportunity

What if anyone could deploy an environmental sensor, contribute real-world data, and receive transparent rewards for helping build a shared environmental intelligence network?

That is what Baayu aims to achieve.

---

## 💡 2. Our Solution

Baayu creates a distributed environmental monitoring ecosystem with three interconnected layers.

| Layer | Solution |
|---|---|
| Physical Infrastructure | ESP32-based sensor nodes collect environmental readings. |
| Intelligent Backend | Processes sensor data, verifies device identity, manages environmental information, and calculates rewards. |
| Blockchain Infrastructure | Solana records node identities and reward balances, enabling transparent on-chain accounting and token claims. |

### What Baayu provides

- Real-time environmental data collection.
- Air quality and environmental monitoring.
- Distributed physical sensor infrastructure.
- Cryptographic device authentication.
- Environmental data APIs for developers.
- Blockchain-based contributor rewards.
- Transparent on-chain reward balances and claims.
- Weather forecasting as an extension of the monitoring platform.

Our goal is not just to collect environmental data. It is to create an ecosystem where people are incentivized to contribute to environmental infrastructure.

---

## 🏗️ 3. System Architecture

Baayu follows a hybrid DePIN architecture that combines off-chain processing with on-chain verification and rewards.

```text
                    BAAYU NETWORK
                          |
             +------------+------------+
             |                         |
       PHYSICAL LAYER             BLOCKCHAIN LAYER
             |                         |
        ESP32 SENSOR              SOLANA BLOCKCHAIN
             |                         |
       DHT11 / MQ135              Anchor Program
             |                         |
      Environmental              Node Account PDA
        Readings                       |
             |                    Reward Balance
             |                         |
             v                         v
       BACKEND SERVER              Token Claims
             |
       Node.js + Express
             |
       +-----+----------------+
       |                      |
   Signature              Environmental
   Verification            Processing
       |                      |
       +----------+-----------+
                  |
               MongoDB
                  |
          +-------+--------+
          |                |
       REST API        Reward Engine
          |                |
      Developers       Solana Sync
                           |
                      On-chain
                      Accounting
```

### Architecture responsibilities

**Physical layer**

ESP32 devices collect environmental information using connected sensors and transmit readings to the backend.

**Backend layer**

The backend authenticates sensor devices, validates incoming readings, stores environmental information, calculates rewards, and communicates with Solana.

**Blockchain layer**

The Solana Anchor program maintains on-chain node identities and reward balances, and executes authorized token claims.

---

## ⚙️ 4. How Baayu Works

### Step 1 — Register a physical sensor node

An administrator registers a new ESP32 device in the Baayu backend.

The system stores its unique node identifier and cryptographic public key.

### Step 2 — Authenticate the device

The device linking process uses a challenge-response mechanism.

1. A user requests to link a sensor.
2. The backend generates a random challenge.
3. The physical device signs the challenge using its private key.
4. The backend verifies the signature.
5. Successful verification establishes ownership and creates the corresponding Solana node account.

This helps prevent unauthorized users from claiming devices they do not control.

### Step 3 — Collect environmental data

The ESP32 collects readings from its connected sensors and transmits them to the backend.

Example sensor payload:

```json
{
  "nodeId": "NODE_001",
  "temperature": 28.5,
  "humidity": 64,
  "aqi": 90,
  "timestamp": 1714298320,
  "signature": "device_signature"
}
```

The actual payload depends on the sensors configured on each node.

### Step 4 — Validate and process readings

The backend:

- Checks whether the node is registered and linked.
- Validates the timestamp and request freshness.
- Verifies the device's cryptographic signature.
- Processes and stores environmental readings.
- Updates the latest sensor state.
- Calculates eligible contributor rewards.

### Step 5 — Synchronize rewards with Solana

Once the accumulated reward reaches the configured threshold, the backend submits an authorized transaction to the Solana Anchor program.

The program updates the corresponding node's on-chain reward balance.

### Step 6 — Claim rewards

The node owner connects their Solana wallet and requests a reward claim.

The smart contract verifies ownership and transfers the eligible tokens from the reward treasury to the user's associated token account.

The result is a transparent, blockchain-verifiable reward process.

---

## ⛓️ 5. Why Blockchain Instead of Web2 Rewards?

This is one of the most important architectural decisions behind Baayu.

We could build the entire platform using traditional Web2 infrastructure. Sensor readings, user accounts, dashboards, and even reward balances could all be maintained in MongoDB.

But that introduces a trust problem.

### The Web2 approach

In a traditional implementation:

```text
Sensor Contribution
        |
        v
   Backend Server
        |
        v
      MongoDB
        |
        v
  User Reward Balance
        |
        v
  Backend Approves
      Withdrawal
```

The backend controls the reward records.

Users must trust the platform to:

- Maintain accurate reward balances.
- Avoid unauthorized balance modifications.
- Process reward withdrawals correctly.
- Provide consistent accounting records.

A database administrator can modify the records. Users cannot independently verify the reward ledger.

### The Baayu approach

Baayu separates ordinary application data from blockchain-based reward accounting.

```text
Sensor Contribution
        |
        v
   Backend Validation
        |
        v
  Reward Calculation
        |
        v
   Solana Transaction
        |
        v
  On-chain Node Account
        |
        v
  Verifiable Reward Balance
        |
        v
   User Claims Tokens
```

### Why Solana?

We use Solana because it provides:

1. **Transparent accounting:** Reward balances are maintained in publicly verifiable on-chain accounts.
2. **Tamper-resistant records:** Confirmed blockchain transactions cannot simply be edited by a database administrator.
3. **Program-controlled transfers:** Smart contracts enforce the rules governing reward distribution and token claims.
4. **Wallet ownership:** Users can interact with their rewards through their own Solana wallets.
5. **Programmability:** Anchor allows us to implement custom node registration, reward accounting, and token distribution logic.

### What stays on Web2 and what goes on-chain?

| Functionality | Technology | Reason |
|---|---|---|
| Sensor data ingestion | Node.js | Fast application processing |
| Device authentication | Cryptographic signatures | Verify physical device identity |
| Environmental readings | MongoDB | Efficient data storage and querying |
| Weather processing | Backend / ML | Data analysis and forecasting |
| Reward calculation | Backend | Flexible business logic |
| Node identity | Solana PDA | Verifiable on-chain ownership |
| Reward accounting | Solana | Transparent reward records |
| Token claiming | Solana | Program-controlled transfers |

**Our philosophy:** We do not put everything on the blockchain. We use blockchain where transparency, verifiability, and independent ownership actually matter.

---

## 🔐 6. Security and Trust

Baayu incorporates multiple security mechanisms to protect its sensor infrastructure and reward system.

| Mechanism | Purpose |
|---|---|
| Device cryptographic signatures | Verify that readings originate from an authenticated device. |
| Challenge-response authentication | Prevent unauthorized device linking. |
| Timestamp validation | Reject stale sensor submissions. |
| Replay protection | Prevent duplicate submissions using request identifiers or sequence tracking. |
| On-chain ownership verification | Ensure reward operations target the correct node owner. |
| PDA-based authority | Restrict protected on-chain operations to authorized program instructions. |
| Admin authorization | Restrict administrative treasury operations. |

Security is implemented across both the backend and blockchain layers rather than relying on a single security mechanism.

---

## 🌦️ 7. Environmental Intelligence & Weather Forecasting

Baayu is designed to go beyond displaying raw sensor readings.

Environmental data can be processed to provide meaningful insights.

### Current monitoring capabilities

- Temperature monitoring.
- Humidity monitoring.
- Air quality monitoring.
- AQI-related environmental information.
- Latest sensor readings and node status.

### Weather intelligence roadmap

We plan to integrate machine learning to analyze historical environmental observations and weather datasets.

Our proposed forecasting approach includes:

- Random Forest-based prediction.
- Historical environmental data analysis.
- Temperature and humidity features.
- Multi-district Nepal weather datasets.
- Rain/no-rain classification.
- 24-hour forecasting.

This can help make localized environmental information more useful for communities, developers, and other applications.

---

## 🔌 8. Developer API

Baayu aims to make environmental information accessible to external applications.

Developers can integrate the network through REST APIs.

**Base URL:** `https://api.baayu.xyz/api/v1`

| Method | Endpoint | Description |
|---|---|---|
| GET | `/weather/current?nodeId=` | Retrieve the latest environmental reading. |
| GET | `/weather/nearby?lat=&lng=&radius=` | Retrieve readings from nearby nodes. |
| GET | `/weather/history?nodeId=&days=` | Retrieve historical environmental readings. |
| GET | `/nodes` | Retrieve registered sensor nodes. |
| POST | `/credit/add` | Add API request credits. |

API access is designed to support developers who want to build applications using localized environmental information.

Authenticated access and usage limits can be managed by the backend.

---

## 🪙 9. Solana Smart Contract

Baayu uses Solana and the Anchor framework to implement its on-chain infrastructure.

### Smart contract instructions

| Instruction | Responsibility |
|---|---|
| `initNode` | Register a sensor node on-chain. |
| `addReward` | Credit eligible rewards to a node account. |
| `claimReward` | Transfer available rewards to the owner's wallet. |
| `buyProduct` | Execute supported token-based purchases. |
| `withdrawTreasury` | Allow authorized administrative treasury withdrawals. |

### On-chain accounts

**NodeAccount PDA**

Stores the permanent on-chain identity and reward information associated with a sensor node.

```rust
pub struct NodeAccount {
    pub owner: Pubkey,
    pub device_public_key: Pubkey,
    pub reward_balance: u64,
    pub bump: u8,
}
```

**Treasury**

The program-controlled treasury manages the token pool used for eligible reward distributions.

### Why Anchor?

Anchor provides a structured framework for building Solana programs with account validation, instruction constraints, and program-derived accounts.

This allows Baayu to implement its reward infrastructure with explicit on-chain rules.

---

## 🎯 10. Real-World Applications

Baayu's infrastructure can support multiple environmental use cases.

| Application | Potential Impact |
|---|---|
| Community air quality monitoring | Improve access to localized air quality information. |
| Agriculture | Provide environmental observations for agricultural decisions. |
| Smart cities | Support distributed environmental monitoring. |
| Research | Make environmental observations accessible to researchers. |
| Developer ecosystem | Enable third-party applications through environmental APIs. |
| Climate awareness | Encourage communities to contribute to environmental monitoring. |

Our long-term goal is to expand the network across different locations in Nepal and eventually beyond.

---

## 🚀 11. Future Roadmap

- [ ] Expand the physical sensor network across multiple districts.
- [ ] Improve sensor calibration and data-quality verification.
- [ ] Introduce machine learning-based weather forecasting.
- [ ] Build a broader environmental data marketplace.
- [ ] Expand developer API integrations.
- [ ] Introduce transparent network contribution analytics.
- [ ] Improve decentralized verification and reward distribution.
- [ ] Support additional environmental sensors and monitoring devices.

---

## 🧰 12. Technology Stack

| Layer | Technologies |
|---|---|
| Hardware | ESP32, DHT11, MQ135, C++ |
| Backend | Node.js, Express.js, TypeScript |
| Database | MongoDB, Mongoose |
| Blockchain | Solana, Anchor Framework |
| Token Standard | SPL Token |
| Frontend | React, Vite |
| Wallet Integration | Solana Wallet Adapter |
| Authentication | JWT, Cryptographic Signatures |
| Machine Learning | Python, Random Forest |
| Infrastructure | Cloud Hosting, REST APIs |

---

## 🛠️ 13. Getting Started

### Prerequisites

- Node.js 18+
- MongoDB
- Solana CLI
- Anchor CLI
- A Solana development wallet
- ESP32 development environment

### Clone the repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd baayu
```

### Configure environment variables

Create your `.env` file using the provided example.

```env
MONGODB_URI=

SOLANA_RPC=https://api.devnet.solana.com
BACKEND_KEYPAIR=

PROGRAM_ID=
TOKEN_MINT=

JWT_SECRET=
```

Never commit private keys, wallet secrets, or production environment variables to Git.

### Start the backend

```bash
npm install
npm run dev
```

### Build and deploy the Anchor program

```bash
cd program

anchor build

anchor deploy --provider.cluster devnet
```

Refer to the individual hardware, frontend, backend, and smart contract directories for their respective setup instructions.

---

## 👥 14. Our Team

Baayu is built by a team of three developers combining expertise in blockchain, backend engineering, frontend development, business strategy, and IoT hardware.

### Everest Paudel

**Blockchain & Backend Development**

GitHub: [@everestp](https://github.com/everestp)

Responsible for Solana Anchor smart contracts, blockchain integration, backend architecture, APIs, device authentication, and reward infrastructure.

### Chetan Paudel

**Frontend Development & Business**

GitHub: [@paudelchetan1112](https://github.com/paudelchetan1112)

Responsible for frontend development, user interface, wallet integration, product experience, and business strategy.

### Bibesh Tharu

**IoT & Hardware Engineering**

GitHub: [@bibesh9800](https://github.com/bibesh9800)

Responsible for ESP32 firmware, physical sensor integration, environmental data collection, and hardware development.

**Together, we are building Baayu to connect physical environmental infrastructure with decentralized technology.**

---

## 🌱 15. Our Vision

We believe environmental monitoring infrastructure should not be limited to expensive centralized monitoring stations.

By combining affordable IoT hardware, accessible environmental data, and transparent blockchain-based incentives, Baayu aims to create a network where communities can actively participate in building environmental infrastructure.

Every sensor contributes data.

Every contribution strengthens the network.

Every verified reward creates an incentive to participate.

**Baayu — Decentralizing Environmental Intelligence, One Sensor at a Time.**

---

## 🏆 Built for HackFest 2026

**Track:** Climate and Sustainability / Web3 & Blockchain

**Event:** HackFest 2026

**Venue:** Lumbini Technological University, Nepalgunj

**Dates:** December 24–26, 2026

**Organized by:** Cyberium Technologies Private Limited

Built with 🌿 for a cleaner, smarter, and more connected future.

---

*Note: Baayu is an evolving project. Capabilities described in the roadmap are planned extensions rather than completed production features. Blockchain reward distribution depends on the deployed Solana program and configured treasury.*
