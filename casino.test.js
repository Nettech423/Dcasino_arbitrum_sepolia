const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("SimpleProvablyFairCasino", function () {
  let casino, owner, player;

  beforeEach(async function () {
    [owner, player] = await ethers.getSigners();
    const Casino = await ethers.getContractFactory("SimpleProvablyFairCasino");
    casino = await Casino.deploy(owner.address, ethers.utils.formatBytes32String("k"), 1, 200, ethers.utils.parseEther("1"));
    await casino.deployed();
    await owner.sendTransaction({ to: casino.address, value: ethers.utils.parseEther("5") });
  });

  it("lets player place a bet and resolves (player wins)", async function () {
    const tx = await casino.connect(player).placeBet(0, { value: ethers.utils.parseEther("0.1") });
    const rc = await tx.wait();
    const ev = rc.events.find(e => e.event === "BetPlaced");
    const requestId = ev.args.requestId;
    await casino.connect(owner).resolveBetForTest(requestId, 0);
    const balance = await ethers.provider.getBalance(casino.address);
    expect(balance.lt(ethers.utils.parseEther("5"))).to.be.true;
  });
});
