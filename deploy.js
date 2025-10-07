const hre = require("hardhat");
require('dotenv').config();

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying contracts with account:", deployer.address);

  // Arbitrum Sepolia VRF details (Chainlink docs)
  const vrfCoordinator = "0x50d47e4142598E3411aA864e08a44284e471AC6f";
  const keyHash = "0x027f94ff1465b3525f9fc03e9ff7d6d2c0953482246dd6ae07570c45d6631414";
  const subscriptionId = Number(process.env.CHAINLINK_SUBSCRIPTION_ID) || 1;
  const houseEdgeBps = 200; // 2%
  const maxBet = hre.ethers.parseEther("0.5");

  const Casino = await hre.ethers.getContractFactory("SimpleProvablyFairCasino");
  const casino = await Casino.deploy(vrfCoordinator, keyHash, subscriptionId, houseEdgeBps, maxBet);
  await casino.deployed();
  console.log("Casino deployed to:", casino.target ?? casino.address);
  console.log("NOTE: Fund your Chainlink VRF subscription and add the contract as a consumer before requesting randomness.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
